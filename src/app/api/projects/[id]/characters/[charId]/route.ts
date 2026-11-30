import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getProjectRepository } from '@/lib/storage';

const patchCharSchema = z.object({
  label: z.string().min(1).max(80).optional(),
  notes: z.string().max(400).optional(),
  activeImageUrl: z.string().min(1).optional(),
  useOriginalAsCanonical: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; charId: string }> }
) {
  try {
    const { id, charId } = await context.params;
    const body = await req.json();
    const parsed = patchCharSchema.parse(body);

    const repo = getProjectRepository();
    const project = repo.getProject(id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    const existing = project.characters.find((c) => c.id === charId);
    if (!existing) {
      return NextResponse.json({ error: 'Character not found' }, { status: 404 });
    }

    const patch: Record<string, unknown> = { ...parsed };
    if (parsed.useOriginalAsCanonical === true) {
      patch.activeImageUrl = existing.originalImageUrl;
    } else if (
      parsed.useOriginalAsCanonical === false &&
      !parsed.activeImageUrl &&
      existing.retryHistoryUrls.length > 0
    ) {
      patch.activeImageUrl =
        existing.retryHistoryUrls[existing.retryHistoryUrls.length - 1];
    }

    const character = repo.updateCharacter(id, charId, patch);
    return NextResponse.json({ character, project: repo.getProject(id) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update character' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; charId: string }> }
) {
  const { id, charId } = await context.params;
  const repo = getProjectRepository();
  const deleted = repo.deleteCharacter(id, charId);
  if (!deleted) {
    return NextResponse.json({ error: 'Character not found' }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, project: repo.getProject(id) });
}
