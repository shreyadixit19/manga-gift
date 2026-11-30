import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { PRESET_CHARACTERS, renderPresetCharacterPng } from '@/lib/presets';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';
import type { CharacterAsset } from '@/types/storybook';

const presetCharSchema = z.object({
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
    const parsed = presetCharSchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const project = repo.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const preset = PRESET_CHARACTERS.find((p) => p.id === parsed.presetId);
    if (!preset) {
      return NextResponse.json({ error: 'Preset character not found' }, { status: 404 });
    }

    const label = parsed.label?.trim() || preset.defaultLabel;
    const charId = nanoid(10);
    const pngBuffer = await renderPresetCharacterPng(preset, project.artStyle);
    const saved = await blob.saveBuffer({
      projectId,
      category: 'characters',
      filename: `${charId}-preset.png`,
      buffer: pngBuffer,
      mimeType: 'image/png',
    });

    const character: CharacterAsset = {
      id: charId,
      projectId,
      label,
      notes: preset.tagline,
      originalImageUrl: saved.publicUrl,
      isOriginalAnimated: true,
      useOriginalAsCanonical: false,
      activeImageUrl: saved.publicUrl,
      retryHistoryUrls: [saved.publicUrl],
      visualBible: preset.visualBible,
      status: 'ready',
      createdAt: new Date().toISOString(),
    };

    repo.addCharacter(character);
    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'user',
      content: `Added pre-existing character "${label}"`,
      createdAt: new Date().toISOString(),
    });
    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'assistant',
      content: `Added **${label}** to your cast! You can rename them right on the card, click **Retry** for a fresh manga variation, upload your own character photos, or move on to settings whenever you're ready.`,
      widgetType: 'character-preview',
      widgetPayload: { characterId: charId },
      quickActions: [
        {
          label: 'Upload Your Own Character',
          action: 'open-character-upload',
          variant: 'secondary',
        },
        {
          label: 'Next: Choose Settings',
          prompt: "I'm ready to add settings next!",
          variant: 'primary',
        },
      ],
      createdAt: new Date(Date.now() + 5).toISOString(),
    });

    return NextResponse.json(
      { character, project: repo.getProject(projectId) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to add preset character' },
      { status: 400 }
    );
  }
}
