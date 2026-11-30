import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIProvider } from '@/lib/ai';
import { runSettingStylize } from '@/lib/ai/director';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

const stylizeSchema = z.object({
  feedback: z.string().max(400).optional(),
  artStyle: z.enum(['bw-manga', 'color-anime']).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; settingId: string }> }
) {
  try {
    const { id, settingId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = stylizeSchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const ai = getAIProvider();

    const setting = await runSettingStylize({
      repo,
      blob,
      ai,
      projectId: id,
      settingId,
      feedback: parsed.feedback,
      artStyleOverride: parsed.artStyle,
    });

    return NextResponse.json({
      setting,
      project: repo.getProject(id),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Setting stylize failed' },
      { status: 500 }
    );
  }
}
