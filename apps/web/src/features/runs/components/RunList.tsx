import { useTranslation } from 'react-i18next';
import { NavLink, useMatch } from 'react-router';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@tillerly/ui/atoms/sidebar';
import { GlyphLines } from '@tillerly/ui/molecules/GlyphLines';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { Async } from '@tillerly/ui/organisms/Async';
import { LoadMore } from '@tillerly/ui/organisms/LoadMore';
import { RUN_ROUTE, runPath } from '@/lib/pages/paths/runs';
import { useRun, useScopeRuns } from '../queries';
import { runRowLineOf } from '../run-facts';
import { runScopeOf, SCOPE_HEADING, type RunScope } from '../run-scope';
import { runGlyphOf } from '../run-status';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

// The rows shown while the list is first read.
const SKELETON_ROWS = 3;

// A session's glyph, its slot, what it does or cost: a row of the list, and of its menu (D218).
export const RunLines = ({ run }: { run: RunView }) => (
  <GlyphLines
    glyph={runGlyphOf({ status: run.status, blocked: run.blockedReason !== null })}
    title={run.slotName}
    meta={runRowLineOf(run)}
    font="mono"
  />
);

// One session of the list: a link to its page, marked when it is the session shown.
const RunRow = ({ run, shown }: { run: RunView; shown: boolean }) => (
  <SidebarMenuItem>
    <SidebarMenuButton asChild size="lg" isActive={shown} className={SELECTED_ENTRY}>
      <NavLink to={inShownTenant(runPath(run.id))}>
        <RunLines run={run} />
      </NavLink>
    </SidebarMenuButton>
  </SidebarMenuItem>
);

const ScopeRuns = ({ scope, shownId }: { scope: RunScope; shownId: string }) => {
  const { t } = useTranslation('runs');
  const runs = useScopeRuns(scope);
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t(SCOPE_HEADING[scope.kind], { name: scope.name })}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <Async
            query={runs}
            loading={Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <SidebarMenuSkeleton key={index} showIcon />
            ))}
          >
            {(list) =>
              list.map((run) => <RunRow key={run.id} run={run} shown={run.id === shownId} />)
            }
          </Async>
        </SidebarMenu>
        <LoadMore list={runs} />
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

// The list of the session shown: its scope, once the session is read.
const RunScopeList = ({ id }: { id: string }) => {
  const run = useRun(id);
  const scope = run.data === undefined ? null : runScopeOf(run.data);
  if (scope === null) {
    return null;
  }
  return <ScopeRuns scope={scope} shownId={id} />;
};

// The sessions beside the one shown, in the sidebar under the navigation while a session's page is
// open: those of its plan, its ticket, or its project's triages, newest first, the current one
// marked. Hidden when the sidebar is collapsed to its icons, where the entry the session's page lights
// opens it in a menu (RunsListMenu, D218).
export const RunList = () => {
  const { t } = useTranslation('runs');
  const id = useMatch(patternInShownTenant(RUN_ROUTE))?.params.id;
  if (id === undefined) {
    return null;
  }
  return (
    <nav aria-label={t('detail.sessions')} className="group-data-[collapsible=icon]:hidden">
      <RunScopeList id={id} />
    </nav>
  );
};
