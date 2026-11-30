import { getAIMode } from '@/lib/ai';
import { getCurrentUser } from '@/lib/auth';
import { getProjectRepository } from '@/lib/storage';
import { HomeClient } from '@/components/home/HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const currentUser = await getCurrentUser();
  const repo = getProjectRepository();
  const projects = repo.listProjects(currentUser ? currentUser.id : null);
  return (
    <HomeClient
      initialProjects={projects}
      aiMode={getAIMode()}
      currentUser={currentUser}
    />
  );
}
