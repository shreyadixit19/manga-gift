import { getAIMode } from '@/lib/ai';
import { getProjectRepository } from '@/lib/storage';
import { HomeClient } from '@/components/home/HomeClient';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const repo = getProjectRepository();
  const projects = repo.listProjects();
  return <HomeClient initialProjects={projects} aiMode={getAIMode()} />;
}
