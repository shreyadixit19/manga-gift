import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIMode, getAIProvider } from '@/lib/ai';
import { handleDirectorChatTurn } from '@/lib/ai/director';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

const chatSchema = z.object({
  message: z.string().min(1).max(4000),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { message } = chatSchema.parse(body);

    const repo = getProjectRepository();
    const blob = getBlobStorage();
    const ai = getAIProvider();

    if (!repo.getProject(id)) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const result = await handleDirectorChatTurn({
      repo,
      blob,
      ai,
      projectId: id,
      userText: message,
    });

    return NextResponse.json({
      ...result,
      aiMode: getAIMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Chat request failed' },
      { status: 500 }
    );
  }
}
