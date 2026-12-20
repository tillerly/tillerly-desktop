import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useMatch } from 'react-router';
import { useActors } from '@/features/actors';
import { useMyActiveRuns } from '@/features/runs';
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
import { Async } from '@tillerly/ui/organisms/Async';
import { AGENT_GLYPH, agentLineOf, agentRowsOf, type AgentRow } from '../agents';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { useOpenHumanActions } from '../queries';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

// The rows the list shows while it is first read: a slot of each agent.
const SKELETON_ROWS = 3;

const ListSkeleton = () => (
  <>
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <SidebarMenuSkeleton key={index} showIcon />
    ))}
  </>
);

// A slot's glyph, its name and what it does: a row of the list, and of its menu (D218).
export const AgentLines = ({ row }: { row: AgentRow }) => (
  <GlyphLines glyph={AGENT_GLYPH[row.doing]} title={row.name} meta={agentLineOf(row, Date.now())} />
);

// A slot: a link to its session or to what it asks; its words alone when it is free.
const AgentRowItem = ({ row }: { row: AgentRow }) => {
  if (row.to === null) {
    return (
      <SidebarMenuItem>
        <div className="flex h-12 items-center gap-2 px-2 text-sm">
          <AgentLines row={row} />
        </div>
      </SidebarMenuItem>
    );
  }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild size="lg">
        <Link to={inShownTenant(row.to)}>
          <AgentLines row={row} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

interface AgentRowsProps {
  // The list's place while it is first read.
  loading: ReactNode;
  children: (rows: AgentRow[]) => ReactNode;
}

// The slots of the member's Runner, once the agents, their sessions and the open human actions are
// read: the list's, and its menu's (D218).
export const AgentRows = ({ loading, children }: AgentRowsProps) => {
  const actors = useActors();
  const runs = useMyActiveRuns();
  const open = useOpenHumanActions();
  return (
    <Async query={actors} loading={loading}>
      {(actorList) => (
        <Async query={runs} loading={loading}>
          {(runList) => (
            <Async query={open} loading={loading}>
              {(openList) =>
                children(agentRowsOf({ actors: actorList, runs: runList, open: openList }))
              }
            </Async>
          )}
        </Async>
      )}
    </Async>
  );
};

const Agents = () => (
  <AgentRows loading={<ListSkeleton />}>
    {(rows) => (
      <SidebarMenu>
        {rows.map((row) => (
          <AgentRowItem key={row.id} row={row} />
        ))}
      </SidebarMenu>
    )}
  </AgentRows>
);

// The Agents in the sidebar while Work is open (CONTEXT.md): one row per slot of the member's
// Runner, what it does now, a link to its session. Hidden when the sidebar is collapsed to its icons,
// where Work's icon opens it in a menu (AgentListMenu, D218).
export const AgentList = () => {
  const { t } = useTranslation('delivery');
  const onWork = useMatch(patternInShownTenant(`${WORK_PATH}/*`));
  if (onWork === null) {
    return null;
  }
  return (
    <nav aria-label={t('agents.title')} className="group-data-[collapsible=icon]:hidden">
      <SidebarGroup>
        <SidebarGroupLabel>{t('agents.title')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <Agents />
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
};
