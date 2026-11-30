import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { getProjectRepository } from '@/lib/storage';
import type { SpeechBubble } from '@/types/storybook';

const bubblesPatchSchema = z.object({
  bubbles: z.array(
    z.object({
      id: z.string().optional(),
      speakerCharacterId: z.string().nullable().default(null),
      speakerLabel: z.string().optional(),
      bubbleType: z.enum(['speech', 'thought', 'shout', 'narration']),
      text: z.string().min(1).max(240),
      anchorX: z.number().min(5).max(95),
      anchorY: z.number().min(5).max(95),
      tailTargetX: z.number().min(2).max(98),
      tailTargetY: z.number().min(2).max(98),
    })
  ),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; panelId: string }> }
) {
  try {
    const { id, panelId } = await context.params;
    const body = await req.json();
    const parsed = bubblesPatchSchema.parse(body);

    const repo = getProjectRepository();
    const bubbles: SpeechBubble[] = parsed.bubbles.map((b) => ({
      ...b,
      id: b.id || nanoid(8),
    }));

    const panel = repo.updatePanelBubbles(id, panelId, bubbles);
    if (!panel) {
      return NextResponse.json({ error: 'Panel not found' }, { status: 404 });
    }

    return NextResponse.json({
      panel,
      project: repo.getProject(id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update bubbles' },
      { status: 400 }
    );
  }
}
