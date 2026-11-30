import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getAIProvider } from '@/lib/ai';
import { extensionForMime } from '@/lib/storage/local-blob-storage';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';
import type { CharacterAsset } from '@/types/storybook';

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
    const forceMangafy = formData.get('forceMangafy') === 'true';

    if (!label) {
      return NextResponse.json(
        { error: 'Please provide a character label/name.' },
        { status: 400 }
      );
    }
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please upload a character image file.' },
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

    const charId = nanoid(10);
    const buffer = Buffer.from(await file.arrayBuffer());
    const savedOrig = await blob.saveBuffer({
      projectId,
      category: 'characters',
      filename: `${charId}-orig${extensionForMime(mimeType)}`,
      buffer,
      mimeType,
    });

    // 1. Inspect whether uploaded image is already animated/manga
    const inspection = await ai.inspectCharacterImage({ buffer, mimeType });

    let activeImageUrl = savedOrig.publicUrl;
    let retryHistoryUrls: string[] = [];
    let visualBible = inspection.appearanceNotes || notes || label;
    let useOriginalAsCanonical = true;

    // 2. Auto-convert non-animated uploads into a consistent animated manga character
    if (!inspection.isAnimated || forceMangafy) {
      const converted = await ai.mangafyCharacter({
        image: { buffer, mimeType },
        label,
        notes: [notes, inspection.appearanceNotes].filter(Boolean).join('. '),
        artStyle: project.artStyle,
        attemptNumber: 1,
      });

      const savedManga = await blob.saveBuffer({
        projectId,
        category: 'characters',
        filename: `${charId}-manga-v1${extensionForMime(converted.mimeType)}`,
        buffer: converted.imageBuffer,
        mimeType: converted.mimeType,
      });

      activeImageUrl = savedManga.publicUrl;
      retryHistoryUrls = [savedManga.publicUrl];
      visualBible = converted.visualBible;
      useOriginalAsCanonical = false;
    }

    const character: CharacterAsset = {
      id: charId,
      projectId,
      label,
      notes,
      originalImageUrl: savedOrig.publicUrl,
      isOriginalAnimated: inspection.isAnimated,
      useOriginalAsCanonical,
      activeImageUrl,
      retryHistoryUrls,
      visualBible,
      status: 'ready',
      createdAt: new Date().toISOString(),
    };

    repo.addCharacter(character);

    // Post a Director chat message showing the character preview card + Retry & Next actions
    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'assistant',
      content: !inspection.isAnimated || forceMangafy
        ? `Meet **${label}**! Since the upload wasn't already animated, I created an animated manga version to keep them consistent across every panel. Don't love the look? Hit **Retry** (or tell me in chat how to tweak them)!`
        : `Meet **${label}**! This upload already looks illustrated, so I kept your original artwork ready to use — or you can click **Manga-fy** anytime to match your book's style.`,
      widgetType: 'character-preview',
      widgetPayload: { characterId: charId },
      quickActions: [
        {
          label: 'Upload Another Character',
          action: 'open-character-upload',
          variant: 'secondary',
        },
        {
          label: 'Next: Add Settings',
          prompt: "I'm done with characters for now — let's add settings!",
          variant: 'primary',
        },
        {
          label: 'Skip to Story',
          prompt: "Let's jump straight into writing the story and choosing panels.",
          variant: 'secondary',
        },
      ],
      createdAt: new Date().toISOString(),
    });

    const updatedProject = repo.getProject(projectId)!;
    return NextResponse.json(
      { character, inspection, project: updatedProject },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Character upload failed' },
      { status: 500 }
    );
  }
}
