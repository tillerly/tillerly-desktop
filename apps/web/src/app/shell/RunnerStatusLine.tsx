import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import type { Access } from '@/features/members';
import { useMyRunner } from '@/features/my-runner';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@tillerly/ui/atoms/sidebar';
import { runnerLineOf } from './runner-line';
import { RunnerMark } from './RunnerMark';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The member's Runner, under the navigation (D138): its icon, whether it is online and how many
// sessions it runs, linking to Settings › Runner. Read at the pace of that page.
const MyRunnerLine = () => {
  const { t } = useTranslation('shell');
  const mine = useMyRunner();
  const line = runnerLineOf(mine.data, mine.isError);
  if (line === null) {
    return null;
  }
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton asChild tooltip={t(line.label)}>
          <NavLink to={inShownTenant(RUNNER_PATH)}>
            <RunnerMark badge={line.badge} />
            <span className="truncate text-text-2">{t(line.label)}</span>
            {line.sessions !== null && (
              <span className="ml-auto font-mono text-2xs text-text-3 tabular-nums">
                {t('runner.sessions', { count: line.sessions })}
              </span>
            )}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

const NOTHING: ComponentType = () => null;

// A member of no team has no Runner to watch (D51).
const LINE_OF: Record<Access, ComponentType> = {
  team: MyRunnerLine,
  organization: NOTHING,
  none: NOTHING,
  personal: MyRunnerLine,
};

// The Runner's line of the sidebar, under the navigation (D138): the member's Runner for an access
// that has one, nothing for the others (D51).
export const RunnerStatusLine = ({ access }: { access: Access }) => {
  const Line = LINE_OF[access];
  return <Line />;
};
