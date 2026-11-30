import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIProvider } from '@/lib/ai';
import { generateSinglePanel } from '@/lib/ai/director';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

const regenSchema = z.object({
  sceneAdjustment: z.string().max(600).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; panelId: string }> }
) {
  try {
    const { id, panelId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = regenSchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const ai = getAIProvider();

    const panel = await generateSinglePanel({
      repo,
      blob,
      ai,
      projectId: id,
      panelId,
      sceneAdjustment: parsed.sceneAdjustment,
    });

    return NextResponse.json({
      panel,
      project: repo.getProject(id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Panel regeneration failed' },
      { status: 500 }
    );
  }
}
