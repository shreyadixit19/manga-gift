import { nanoid } from 'nanoid';
import { getAIProvider } from '@/lib/ai';
import { generateSinglePanel } from '@/lib/ai/director';
import { getBlobStorage, getProjectRepository } from '@/lib/storage';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params;
  const url = new URL(req.url);
  const onlyPending = url.searchParams.get('onlyPending') === 'true';

  const repo = getProjectRepository();
  const blob = getBlobStorage();
  const ai = getAIProvider();

  const project = repo.getProject(projectId);
  if (!project) {
    return new Response(JSON.stringify({ error: 'Project not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (project.panels.length === 0) {
    return new Response(
      JSON.stringify({ error: 'No panels drafted yet. Please create a storyboard first.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  repo.updateProject(projectId, { phase: 'generating' });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, payload: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
        );
      };

      try {
        const targetPanels = onlyPending
          ? project.panels.filter((p) => p.status !== 'ready' || !p.imageUrl)
          : project.panels;
        const total = targetPanels.length;
        send('start', { total, projectId });

        for (let i = 0; i < total; i++) {
          const panel = targetPanels[i];
          send('panel_start', {
            panelId: panel.id,
            index: i,
            total,
          });

          try {
            const generated = await generateSinglePanel({
              repo,
              blob,
              ai,
              projectId,
              panelId: panel.id,
            });
            send('panel_complete', {
              panel: generated,
              index: i,
              total,
            });
          } catch (err) {
            const message =
              err instanceof Error ? err.message : 'Panel generation failed';
            repo.updatePanel(projectId, panel.id, {
              status: 'error',
              errorMessage: message,
            });
            send('panel_error', {
              panelId: panel.id,
              index: i,
              error: message,
            });
          }
        }

        repo.updateProject(projectId, { phase: 'ready' });
        repo.addMessage({
          id: nanoid(10),
          projectId,
          role: 'assistant',
          content:
            'Your manga storybook is ready! You can click any speech bubble to edit or drag it, regenerate any individual panel, or open the interactive **Storybook Reader** to flip through and share your gift.',
          widgetType: 'storybook-ready',
          widgetPayload: {},
          quickActions: [
            {
              label: 'Open Storybook Reader',
              action: 'open-reader',
              variant: 'primary',
            },
          ],
          createdAt: new Date().toISOString(),
        });

        send('done', {
          project: repo.getProject(projectId),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
