import { Navigate } from 'react-router';
import { projectPath } from '@/lib/pages/paths/workspace';
import { ProjectsPage } from '../ProjectsPage';
import { useProjects } from '../queries';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Projects with no project in the URL goes to the first (as the Builder and Plans do), in the
// API's order: the project configured never changes under the member when a switch reorders the
// rows. Until the projects are read — or when there is none — the page itself.
export const FirstProjectRedirect = () => {
  const first = useProjects().data?.at(0);
  if (first === undefined) {
    return <ProjectsPage id={null} />;
  }
  return <Navigate to={inShownTenant(projectPath(first.id))} replace />;
};
