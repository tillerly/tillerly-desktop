import type { ComponentType } from 'react';
import { useParams } from 'react-router';
import type { PageDescriptor, PagePlace } from '@/lib/pages/page';
import { useShellAccess } from '../shell/access-context';
import { NotFoundPage } from './NotFoundPage';
import { membersHomeOf, OUTSIDE_HOME } from './way-home';

// A page of the dashboard rendered with the URL's parameters, or, when they are wrong, the Page not
// found of its place: the home of what the person reaches in the frame and Settings, the root
// outside the frame.
//
// Page not found in the members' frame, back to the home of what the person reaches (D51).
export const MembersNotFound = () => <NotFoundPage home={membersHomeOf(useShellAccess())} />;

const OutsideNotFound = () => <NotFoundPage home={OUTSIDE_HOME} />;

// Each place's Page not found: the members' frame and Settings know who asks, and outside the frame
// no one is known.
const NOT_FOUND_IN: Record<PagePlace, ComponentType> = {
  frame: MembersNotFound,
  settings: MembersNotFound,
  outside: OutsideNotFound,
};

// The page of a route, given the URL's parameters; Page not found, in its place, when they are wrong.
export const PageRoute = ({ page }: { page: PageDescriptor }) => {
  const shown = page.render(useParams());
  const NotFound = NOT_FOUND_IN[page.place];
  if (shown === null) {
    return <NotFound />;
  }
  return shown;
};
