import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { PauseIcon, PlayIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useMachine } from '@/features/machine';
import type { Access } from '@/features/members';
import { SessionsMenu, useMyRunner } from '@/features/my-runner';
import { headFactsOf, headOf } from '@/features/runner';
import { clientOf, type DashboardClient } from '@/lib/desktop/desktop';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@tillerly/ui/atoms/sidebar';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { machineBadgeOf, runnerLineOf } from './runner-line';
import { RunnerMark } from './RunnerMark';
import { useReadAgainOnPhase } from './use-read-again';

// Pause and Resume beside the line (D204): what its button does next is its glyph. Not seen with the
// sidebar collapsed, where Settings › This machine offers the same choices: a plain button for the
// one, the menu once Stop now joins it.
const PauseAction = ({ mine }: { mine: MyRunnerView | undefined }) => {
  const { t } = useTranslation('pause');
  if (mine === undefined) {
    return null;
  }
  const Icon = mine.paused ? PlayIcon : PauseIcon;
  return (
    <SessionsMenu mine={mine}>
      <SidebarMenuAction aria-label={t('menu')}>
        <Icon />
      </SidebarMenuAction>
    </SessionsMenu>
  );
};

// How many sessions the line counts on its right; none when its words say it, or the machine is not
// at work.
const SessionsCount = ({ sessions }: { sessions: number | null }) => {
  const { t } = useTranslation('shell');
  if (sessions === null) {
    return null;
  }
  return (
    <span className="ml-auto font-mono text-2xs text-text-3 tabular-nums">
      {t('runner.sessions', { count: sessions })}
    </span>
  );
};

interface LineLinkProps {
  badge: GlyphState | null;
  label: string;
  sessions: number | null;
  mine: MyRunnerView | undefined;
}

// The line: the bot with its glyph, its words, linking to Settings › This machine; its words the
// tooltip when the sidebar is collapsed to its icons.
const LineLink = ({ badge, label, sessions, mine }: LineLinkProps) => (
  <SidebarMenu>
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={label}>
        <NavLink to={inShownTenant(RUNNER_PATH)}>
          <RunnerMark badge={badge} />
          <span className="truncate text-text-2">{label}</span>
          <SessionsCount sessions={sessions} />
        </NavLink>
      </SidebarMenuButton>
      <PauseAction mine={mine} />
    </SidebarMenuItem>
  </SidebarMenu>
);

// In a browser: the connection's words (CONTEXT.md, Machine) — whether the API hears the machine — and
// the sessions it runs while it does. Read at the pace of Settings › This machine.
const ConnectionLine = () => {
  const { t } = useTranslation('shell');
  const mine = useMyRunner();
  const line = runnerLineOf(mine.data, mine.isError);
  if (line === null) {
    return null;
  }
  return (
    <LineLink badge={line.badge} label={t(line.label)} sessions={line.sessions} mine={mine.data} />
  );
};

// In Tillerly Desktop, once the API answered: what This machine's head says (D206), the phase from the
// application, the pause from the API. The sessions that wait are not read here: paused, it says
// Paused alone, or the sessions that finish.
const HeadLine = ({ mine, machine }: { mine: MyRunnerView; machine: DesktopMachine | null }) => {
  const { t } = useTranslation('runner');
  const head = headOf(headFactsOf(mine, machine, undefined));
  return (
    <LineLink
      badge={machineBadgeOf(head)}
      label={t(head.key, { count: head.count })}
      sessions={null}
      mine={mine}
    />
  );
};

// In Tillerly Desktop: the machine as the application tells it, the API read again when its phase
// moves; until the API answered, the connection's line.
const MachineLine = () => {
  const mine = useMyRunner();
  const machine = useMachine();
  useReadAgainOnPhase(machine?.phase);
  if (mine.data === undefined) {
    return <ConnectionLine />;
  }
  return <HeadLine mine={mine.data} machine={machine ?? null} />;
};

// Where the dashboard runs says which words the line speaks: one vocabulary where the state is known.
const LINE_IN: Record<DashboardClient, ComponentType> = {
  browser: ConnectionLine,
  desktop: MachineLine,
};

const MyMachineLine = () => {
  const Line = LINE_IN[clientOf()];
  return <Line />;
};

const NOTHING: ComponentType = () => null;

// A member of no team has no machine to watch (D51).
const LINE_OF: Record<Access, ComponentType> = {
  team: MyMachineLine,
  organization: NOTHING,
  none: NOTHING,
  personal: MyMachineLine,
};

// The machine's line of the sidebar, under the navigation (D138): the member's machine for an access
// that has one, nothing for the others (D51).
export const RunnerStatusLine = ({ access }: { access: Access }) => {
  const Line = LINE_OF[access];
  return <Line />;
};
