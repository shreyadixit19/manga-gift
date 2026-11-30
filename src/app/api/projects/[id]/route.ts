import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAIMode } from '@/lib/ai';
import { canUserAccessProject, getCurrentUser } from '@/lib/auth';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

const patchProjectSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  dedication: z.string().max(500).optional(),
  artStyle: z.enum(['bw-manga', 'color-anime']).optional(),
  readingDirection: z.enum(['ltr', 'rtl']).optional(),
  storyPrompt: z.string().max(5000).optional(),
  panelCountMode: z.enum(['fixed', 'auto']).optional(),
  targetPanelCount: z.number().int().min(2).max(16).optional(),
  phase: z
    .enum(['welcome', 'characters', 'settings', 'story', 'storyboard', 'generating', 'ready'])
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const repo = getProjectRepository();
  const project = repo.getProject(id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }
  return NextResponse.json({ project, aiMode: getAIMode() });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const repo = getProjectRepository();
    const existing = repo.getProject(id);
    if (!existing) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const user = await getCurrentUser();
    if (!canUserAccessProject(existing, user)) {
      return NextResponse.json(
        { error: 'You do not have permission to edit this storybook.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = patchProjectSchema.parse(body);
    const project = repo.updateProject(id, parsed);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    return NextResponse.json({ project, aiMode: getAIMode() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update project' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const repo = getProjectRepository();
  const existing = repo.getProject(id);
  if (!existing) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const user = await getCurrentUser();
  if (!canUserAccessProject(existing, user)) {
    return NextResponse.json(
      { error: 'You do not have permission to delete this storybook.' },
      { status: 403 }
    );
  }

  const blob = getBlobStorage();
  const deleted = repo.deleteProject(id);
  if (!deleted) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }
  await blob.deleteProjectAssets(id);
  return NextResponse.json({ deleted: true });
}
