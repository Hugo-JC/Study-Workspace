import { ProjectWorkspace } from '@/components/projects/ProjectWorkspace';

export default async function SharedProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ProjectWorkspace projectId={projectId} />;
}
