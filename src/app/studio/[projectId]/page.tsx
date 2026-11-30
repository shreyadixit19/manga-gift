import { notFound } from 'next/navigation';
import { getAIMode } from '@/lib/ai';
import { getCurrentUser } from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';
import { StudioWorkspace } from '@/components/studio/StudioWorkspace';

export const dynamic = 'force-dynamic';

export default async function StudioPage(props: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await props.params;
  const repo = getProjectRepository();
  const project = repo.getProject(projectId);

  if (!project) {
    notFound();
  }

  const currentUser = await getCurrentUser();

  return (
    <StudioWorkspace
      initialProject={project}
      aiMode={getAIMode()}
      currentUser={currentUser}
    />
  );
}
