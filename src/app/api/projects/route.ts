import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIMode } from '@/lib/ai';
import { getCurrentUser } from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';

const createProjectSchema = z.object({
  title: z.string().max(120).optional(),
  dedication: z.string().max(400).optional(),
  artStyle: z.enum(['bw-manga', 'color-anime']).optional(),
  readingDirection: z.enum(['ltr', 'rtl']).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  const repo = getProjectRepository();
  return NextResponse.json({
    projects: repo.listProjects(user ? user.id : null),
    user,
    aiMode: getAIMode(),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createProjectSchema.parse(body);
    const user = await getCurrentUser();
    const repo = getProjectRepository();
    const project = repo.createProject({
      ...parsed,
      artStyle: parsed.artStyle ?? 'color-anime',
      ownerId: user?.id ?? null,
    });
    return NextResponse.json(
      { project, aiMode: getAIMode() },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid request' },
      { status: 400 }
    );
  }
}
