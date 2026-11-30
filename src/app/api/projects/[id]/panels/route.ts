import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { getProjectRepository } from '@/lib/storage';
import type { PanelItem } from '@/types/storybook';

const bubbleSchema = z.object({
  id: z.string().optional(),
  speakerCharacterId: z.string().nullable().default(null),
  speakerLabel: z.string().optional(),
  bubbleType: z.enum(['speech', 'thought', 'shout', 'narration']).default('speech'),
  text: z.string().min(1).max(240),
  anchorX: z.number().min(0).max(100).default(28),
  anchorY: z.number().min(0).max(100).default(20),
  tailTargetX: z.number().min(0).max(100).default(36),
  tailTargetY: z.number().min(0).max(100).default(44),
});

const panelSchema = z.object({
  id: z.string().optional(),
  sceneDescription: z.string().min(1).max(2000),
  cameraNote: z.string().max(200).optional().default('Medium shot'),
  characterIds: z.array(z.string()).default([]),
  settingId: z.string().nullable().default(null),
  imageUrl: z.string().nullable().optional().default(null),
  bubbles: z.array(bubbleSchema).default([]),
  status: z.enum(['draft', 'generating', 'ready', 'error']).optional().default('draft'),
});

const putPanelsSchema = z.object({
  panels: z.array(panelSchema).min(1).max(16),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const body = await req.json();
    const parsed = putPanelsSchema.parse(body);

    const repo = getProjectRepository();
    const project = repo.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const items: PanelItem[] = parsed.panels.map((p, idx) => ({
      id: p.id || nanoid(10),
      projectId,
      orderIndex: idx,
      sceneDescription: p.sceneDescription,
      cameraNote: p.cameraNote,
      characterIds: p.characterIds,
      settingId: p.settingId,
      imageUrl: p.imageUrl ?? null,
      bubbles: p.bubbles.map((b) => ({
        id: b.id || nanoid(8),
        speakerCharacterId: b.speakerCharacterId,
        speakerLabel: b.speakerLabel,
        bubbleType: b.bubbleType,
        text: b.text,
        anchorX: b.anchorX,
        anchorY: b.anchorY,
        tailTargetX: b.tailTargetX,
        tailTargetY: b.tailTargetY,
      })),
      status: p.status,
      errorMessage: null,
    }));

    const panels = repo.replacePanels(projectId, items);
    repo.updateProject(projectId, {
      targetPanelCount: panels.length,
      phase: project.phase === 'ready' ? 'ready' : 'storyboard',
    });

    return NextResponse.json({
      panels,
      project: repo.getProject(projectId),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save panels' },
      { status: 400 }
    );
  }
}
