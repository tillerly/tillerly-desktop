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
// of no team has only the teams (D51). It takes the main pane's height, as a page of the frame does:
// a section of two panes (Projects) fills what the checklist leaves, each pane scrolling on its
// own; a section of one is as tall as it is, and the main pane scrolls it.
export const SettingsLayout = () => {
  const access = useShellAccess();
  const Checklist = CHECKLIST_OF[access];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Checklist />
      <Outlet context={access} />
    </div>
  );
};
