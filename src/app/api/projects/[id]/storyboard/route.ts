import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { getAIProvider } from '@/lib/ai';
import { draftSpecsToPanels } from '@/lib/ai/director';
import { getProjectRepository } from '@/lib/storage';

const storyboardSchema = z.object({
  storyPrompt: z.string().min(1).max(5000),
  panelCountMode: z.enum(['fixed', 'auto']).default('fixed'),
  targetPanelCount: z.number().int().min(2).max(16).default(6),
  editInstruction: z.string().max(1000).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await context.params;
    const body = await req.json();
    const parsed = storyboardSchema.parse(body);

    const repo = getProjectRepository();
    const ai = getAIProvider();
    const project = repo.getProject(projectId);
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const draft = await ai.generateStoryboard({
      storyPrompt: parsed.storyPrompt,
      panelCountMode: parsed.panelCountMode,
      targetPanelCount: parsed.targetPanelCount,
      artStyle: project.artStyle,
      characters: project.characters,
      settings: project.settings,
      existingPanels: project.panels.length > 0 ? project.panels : undefined,
      editInstruction: parsed.editInstruction,
    });

    const panels = draftSpecsToPanels(project, draft.panels);
    repo.replacePanels(projectId, panels);
    repo.updateProject(projectId, {
      title:
        project.title === 'Untitled Manga Gift' ? draft.title : project.title,
      storyPrompt: parsed.storyPrompt,
      panelCountMode: parsed.panelCountMode,
      targetPanelCount: panels.length,
      phase: 'storyboard',
    });

    repo.addMessage({
      id: nanoid(10),
      projectId,
      role: 'assistant',
      content: `I've drafted a **${panels.length}-panel storyboard** for **"${project.title === 'Untitled Manga Gift' ? draft.title : project.title}"**! You can edit any panel's scene, characters, setting, or speech bubbles directly below — or just tell me in chat what you want changed.`,
      widgetType: 'storyboard-editor',
      widgetPayload: {},
      quickActions: [
        {
          label: 'Generate Storybook Now',
          action: 'generate-storybook',
          variant: 'primary',
        },
        {
          label: 'Switch to 8 Panels',
          prompt: 'Please update the storyboard to 8 panels.',
          variant: 'secondary',
        },
      ],
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      panels,
      project: repo.getProject(projectId),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Storyboard generation failed' },
      { status: 500 }
    );
  }
}
