import type { Access } from '@/features/members';
import type { ComponentType } from 'react';
import { Outlet } from 'react-router';
import { useShellAccess } from '../shell/access-context';
import { FirstStartChecklist } from './FirstStartChecklist';

const NOTHING: ComponentType = () => null;

// The checklist of the first start, for a member of a team: the agents do not work for one of no
// team yet (D51).
const CHECKLIST_OF: Record<Access, ComponentType> = {
  team: FirstStartChecklist,
  organization: NOTHING,
  none: NOTHING,
  personal: FirstStartChecklist,
};

// Settings: the checklist of the first start while something is missing, then the section open. The
// sections are listed in the sidebar (SettingsSectionList, D138); each is a route of its own. A member
// of no team has only the teams (D51).
//
// The banners, the checklist and the section scroll as one column, the main pane's (D218): no box of
// its own, so that both are the main pane's rows, under the banners. The section is as tall as the main
// pane, so that once the banners and the checklist are scrolled past, a section of two panes (Projects)
// takes the whole height, each pane scrolling on its own; a section of one taller than that runs on
// below it, and the main pane scrolls it.
export const SettingsLayout = () => {
  const access = useShellAccess();
  const Checklist = CHECKLIST_OF[access];
  return (
    <>
      <Checklist />
      <div className="flex h-full shrink-0 flex-col">
        <Outlet context={access} />
      </div>
    </>
  );
};
