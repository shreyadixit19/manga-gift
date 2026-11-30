import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIProvider } from '@/lib/ai';
import { runCharacterMangafy } from '@/lib/ai/director';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

const retrySchema = z.object({
  feedback: z.string().max(400).optional(),
  artStyle: z.enum(['bw-manga', 'color-anime']).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; charId: string }> }
) {
  try {
    const { id, charId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = retrySchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const ai = getAIProvider();

    const character = await runCharacterMangafy({
      repo,
      blob,
      ai,
      projectId: id,
      charId,
      feedback: parsed.feedback,
      artStyleOverride: parsed.artStyle,
    });

    return NextResponse.json({
      character,
      project: repo.getProject(id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Retry manga-fy failed' },
      { status: 500 }
    );
  }
}
