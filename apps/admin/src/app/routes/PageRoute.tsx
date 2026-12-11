import { useParams } from 'react-router';
import type { PageDescriptor } from '@/lib/pages/page';
import { NotFoundPage } from './NotFoundPage';
import { PANEL_HOME } from './way-home';

// Page not found in the panel's frame, back to the organizations (D116): any address of nothing, and a
// page whose parameters name nothing. The sign-in, the one page outside the frame, has no parameter.
export const PanelNotFound = () => <NotFoundPage home={PANEL_HOME} />;

// The page of a route, given the URL's parameters; Page not found when they are wrong.
export const PageRoute = ({ page }: { page: PageDescriptor }) => {
  const shown = page.render(useParams());
  if (shown === null) {
    return <PanelNotFound />;
  }
  return shown;
};
