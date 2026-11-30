import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { PRESET_SETTINGS, renderPresetSettingPng } from '@/lib/presets';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';
import type { SettingAsset } from '@/types/storybook';

const presetSettingSchema = z.object({
  presetId: z.string().min(1),
  label: z.string().min(1).max(80).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const body = await req.json();
    const parsed = presetSettingSchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const project = repo.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const preset = PRESET_SETTINGS.find((p) => p.id === parsed.presetId);
    if (!preset) {
      return NextResponse.json({ error: 'Preset setting not found' }, { status: 404 });
    }

    const label = parsed.label?.trim() || preset.defaultLabel;
    const settingId = nanoid(10);
    const pngBuffer = await renderPresetSettingPng(preset, project.artStyle);
    const saved = await blob.saveBuffer({
      projectId,
      category: 'settings',
      filename: `${settingId}-preset.png`,
      buffer: pngBuffer,
      mimeType: 'image/png',
    });

    const setting: SettingAsset = {
      id: settingId,
      projectId,
      label,
      notes: preset.tagline,
      originalImageUrl: saved.publicUrl,
      useOriginalAsCanonical: false,
      activeImageUrl: saved.publicUrl,
      retryHistoryUrls: [saved.publicUrl],
      visualSummary: preset.visualSummary,
      status: 'ready',
      createdAt: new Date().toISOString(),
    };

    repo.addSetting(setting);
    repo.updateProject(projectId, { phase: 'settings' });
    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'user',
      content: `Added pre-existing setting "${label}"`,
      createdAt: new Date().toISOString(),
    });
    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'assistant',
      content: `Added **${label}** to your storybook world! You can add more settings (upload your own or pick another preset), or move on to writing your story and choosing how many panels you want.`,
      widgetType: 'setting-preview',
      widgetPayload: { settingId },
      quickActions: [
        {
          label: 'Upload Your Own Setting',
          action: 'open-setting-upload',
          variant: 'secondary',
        },
        {
          label: 'Next: Describe Story & Panels',
          prompt: "Let's write the story and choose how many panels!",
          variant: 'primary',
        },
      ],
      createdAt: new Date(Date.now() + 5).toISOString(),
    });

    return NextResponse.json(
      { setting, project: repo.getProject(projectId) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to add preset setting' },
      { status: 400 }
    );
  }
}
