import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIMode } from '@/lib/ai';
import { getProjectRepository } from '@/lib/storage';

const createProjectSchema = z.object({
  title: z.string().max(120).optional(),
  dedication: z.string().max(400).optional(),
  artStyle: z.enum(['bw-manga', 'color-anime']).optional(),
  readingDirection: z.enum(['ltr', 'rtl']).optional(),
});

export async function GET() {
  const repo = getProjectRepository();
  return NextResponse.json({
    projects: repo.listProjects(),
    aiMode: getAIMode(),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = createProjectSchema.parse(body);
    const repo = getProjectRepository();
    const project = repo.createProject(parsed);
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
