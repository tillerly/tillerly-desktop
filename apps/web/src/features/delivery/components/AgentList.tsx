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

const RowText = ({ row }: { row: AgentRow }) => (
  <GlyphLines glyph={AGENT_GLYPH[row.doing]} title={row.name} meta={agentLineOf(row, Date.now())} />
);

// A slot: a link to its session or to what it asks; its words alone when it is free.
const AgentRowItem = ({ row }: { row: AgentRow }) => {
  if (row.to === null) {
    return (
      <SidebarMenuItem>
        <div className="flex h-12 items-center gap-2 px-2 text-sm">
          <RowText row={row} />
        </div>
      </SidebarMenuItem>
    );
  }
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild size="lg">
        <Link to={inShownTenant(row.to)}>
          <RowText row={row} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

const Agents = () => {
  const actors = useActors();
  const runs = useMyActiveRuns();
  const open = useOpenHumanActions();
  return (
    <Async query={actors} loading={<ListSkeleton />}>
      {(actorList) => (
        <Async query={runs} loading={<ListSkeleton />}>
          {(runList) => (
            <Async query={open} loading={<ListSkeleton />}>
              {(openList) => (
                <SidebarMenu>
                  {agentRowsOf({ actors: actorList, runs: runList, open: openList }).map((row) => (
                    <AgentRowItem key={row.id} row={row} />
                  ))}
                </SidebarMenu>
              )}
            </Async>
          )}
        </Async>
      )}
    </Async>
  );
};

// The Agents in the sidebar while Work is open (CONTEXT.md): one row per slot of the member's
// Runner, what it does now, a link to its session.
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
