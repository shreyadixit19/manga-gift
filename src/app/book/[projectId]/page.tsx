import { notFound } from 'next/navigation';
import { getProjectRepository } from '@/lib/storage';
import { StorybookReader } from '@/components/reader/StorybookReader';

export const dynamic = 'force-dynamic';

export default async function StorybookPage(props: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await props.params;
  const repo = getProjectRepository();
  const project = repo.getProject(projectId);

  if (!project) {
    notFound();
  }

  return <StorybookReader project={project} />;
}
