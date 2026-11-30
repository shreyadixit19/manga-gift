import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getAIProvider } from '@/lib/ai';
import { extensionForMime } from '@/lib/storage/local-blob-storage';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';
import type { SettingAsset } from '@/types/storybook';

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const ai = getAIProvider();

    const project = repo.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get('image');
    const label = String(formData.get('label') || '').trim();
    const notes = String(formData.get('notes') || '').trim();
    const stylizeNow = formData.get('stylize') === 'true';

    if (!label) {
      return NextResponse.json(
        { error: 'Please provide a setting label/name.' },
        { status: 400 }
      );
    }
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please upload a setting image file.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Image must be smaller than 10 MB.' },
        { status: 400 }
      );
    }
    const mimeType = file.type || 'image/png';
    if (!ALLOWED_MIME.has(mimeType.toLowerCase())) {
      return NextResponse.json(
        { error: 'Supported image formats: PNG, JPEG, WebP.' },
        { status: 400 }
      );
    }

    const settingId = nanoid(10);
    const buffer = Buffer.from(await file.arrayBuffer());
    const savedOrig = await blob.saveBuffer({
      projectId,
      category: 'settings',
      filename: `${settingId}-orig${extensionForMime(mimeType)}`,
      buffer,
      mimeType,
    });

    let activeImageUrl = savedOrig.publicUrl;
    let retryHistoryUrls: string[] = [];
    let visualSummary = notes || label;
    let useOriginalAsCanonical = true;

    if (stylizeNow) {
      const stylized = await ai.stylizeSetting({
        image: { buffer, mimeType },
        label,
        notes,
        artStyle: project.artStyle,
        attemptNumber: 1,
      });
      const savedManga = await blob.saveBuffer({
        projectId,
        category: 'settings',
        filename: `${settingId}-manga-v1${extensionForMime(stylized.mimeType)}`,
        buffer: stylized.imageBuffer,
        mimeType: stylized.mimeType,
      });
      activeImageUrl = savedManga.publicUrl;
      retryHistoryUrls = [savedManga.publicUrl];
      visualSummary = stylized.visualSummary;
      useOriginalAsCanonical = false;
    }

    const setting: SettingAsset = {
      id: settingId,
      projectId,
      label,
      notes,
      originalImageUrl: savedOrig.publicUrl,
      useOriginalAsCanonical,
      activeImageUrl,
      retryHistoryUrls,
      visualSummary,
      status: 'ready',
      createdAt: new Date().toISOString(),
    };

    repo.addSetting(setting);
    repo.updateProject(projectId, { phase: 'settings' });

    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'assistant',
      content: `Added setting **${label}**! You can keep the reference photo as-is or click **Stylize as Manga Background** so the world matches your characters seamlessly.`,
      widgetType: 'setting-preview',
      widgetPayload: { settingId },
      quickActions: [
        {
          label: 'Add Another Setting',
          action: 'open-setting-upload',
          variant: 'secondary',
        },
        {
          label: 'Next: Describe Story & Panels',
          prompt: "Ready for the story! Let's choose how many panels and write the plot.",
          variant: 'primary',
        },
      ],
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      { setting, project: repo.getProject(projectId) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Setting upload failed' },
      { status: 500 }
    );
  }
}
