import type {
  BuilderTicketStatus,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { ListFilterIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useMatch, useSearchParams } from 'react-router';
import { count } from '@tillerly/ui/lib/format/format';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from '@tillerly/ui/atoms/sidebar';
import { GlyphLines } from '@tillerly/ui/molecules/GlyphLines';
import { Async } from '@tillerly/ui/organisms/Async';
import { SELECTED_ENTRY } from '@tillerly/ui/molecules/selection';
import { TICKET_STATUS } from '../labels';
import {
  BUILDER_START_PATH,
  BUILDER_TICKET_ROUTE,
  builderTicketPath,
} from '@/lib/pages/paths/builder';
import { useBuilderTicketLists } from '../queries';
import {
  groupHeadingOf,
  rowStepOf,
  ticketGlyphOf,
  ticketGroupsOf,
  visibleRowsOf,
  VISIBLE_ROWS,
  type TicketGroup,
  type TicketGroupView,
} from '../ticket-groups';
import {
  LIST_EMPTY,
  LIST_STATUSES,
  listSearchOf,
  STATUS_PARAM,
  statusOf,
  withStatus,
} from '../ticket-list';
import { NeedsYouAnnouncer } from './NeedsYouAnnouncer';
import { inShownTenant, patternInShownTenant } from '@/lib/pages/tenant-paths';

interface RowProps {
  ticket: BuilderTicketView;
  group: TicketGroup;
  selected: boolean;
  search: string;
}

// A Builder ticket's glyph, its summary, its key and the Step that waits for the member: a row of the
// list, and of its menu (D218).
export const TicketLines = ({
  ticket,
  group,
}: {
  ticket: BuilderTicketView;
  group: TicketGroup;
}) => {
  const { t } = useTranslation('builder');
  return (
    <GlyphLines
      glyph={ticketGlyphOf(group, ticket)}
      title={ticket.summary}
      meta={
        <>
          {ticket.key}
          {t('separator')}
          {t(rowStepOf(ticket))}
        </>
      }
      font="mono"
    />
  );
};

// One Builder ticket of the list: a link to its page.
const TicketRow = ({ ticket, group, selected, search }: RowProps) => (
  <SidebarMenuItem>
    <SidebarMenuButton asChild size="lg" isActive={selected} className={SELECTED_ENTRY}>
      <NavLink to={inShownTenant({ pathname: builderTicketPath(ticket.id), search })}>
        <TicketLines ticket={ticket} group={group} />
      </NavLink>
    </SidebarMenuButton>
  </SidebarMenuItem>
);

interface GroupProps {
  view: TicketGroupView;
  status: BuilderTicketStatus;
  selectedId: string | null;
  search: string;
}

// A group under its heading — its status, for the done and the declined —, its first rows, and how
// many more it holds.
const TicketGroupRows = ({ view, status, selectedId, search }: GroupProps) => {
  const { t } = useTranslation('builder');
  const [open, setOpen] = useState(false);
  const { rows, more } = visibleRowsOf({ tickets: view.tickets, open, selectedId });
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="flex items-center gap-1.5 px-2 pt-2 text-xs font-medium text-text-3">
        {t(groupHeadingOf(view.group, status))}
        <span className="font-mono">{count(view.tickets.length)}</span>
      </h3>
      <SidebarMenu>
        {rows.map((ticket) => (
          <TicketRow
            key={ticket.id}
            ticket={ticket}
            group={view.group}
            selected={ticket.id === selectedId}
            search={search}
          />
        ))}
      </SidebarMenu>
      {more > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md px-2 py-1 text-left text-xs text-text-3 hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
        >
          {t('list.more', { count: more })}
        </button>
      )}
    </div>
  );
};

// How many tickets a status holds, once read.
const StatusCount = ({ list }: { list: BuilderTicketView[] | undefined }) => {
  if (list === undefined) {
    return null;
  }
  return <span className="ml-auto font-mono text-xs text-text-3">{count(list.length)}</span>;
};

// Which tickets the list shows — the active ones unless the URL asks for the done or the declined —
// in a menu on its heading, each with how many it holds.
const StatusMenu = ({
  status,
  lists,
}: {
  status: BuilderTicketStatus;
  lists: ReturnType<typeof useBuilderTicketLists>;
}) => {
  const { t } = useTranslation('builder');
  const [params, setParams] = useSearchParams();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarGroupAction aria-label={t('list.show', { status: t(TICKET_STATUS[status].label) })}>
          <ListFilterIcon />
        </SidebarGroupAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup
          value={status}
          onValueChange={(value) =>
            setParams(withStatus(params, statusOf(value)), { replace: true })
          }
        >
          {LIST_STATUSES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {t(TICKET_STATUS[option].label)}
              <StatusCount list={lists[option].data} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// The rows the list shows while it is first read: about as many as the agents hold at once.
const ListSkeleton = () => (
  <>
    {Array.from({ length: VISIBLE_ROWS }, (_, index) => (
      <SidebarMenuSkeleton key={index} showIcon />
    ))}
  </>
);

// The Builder tickets in the sidebar, under the navigation, while a page of the Builder other than
// Start Workflow is open (D138, BuilderSidebar): in three groups — Needs you, Working, Waiting on
// others —, each row a link to its ticket's page, and Start Workflow at the foot. Each
// ticket is a route of its own, so a reload, a link or Back keeps it. Hidden when the sidebar is
// collapsed to its icons, where the Builder's icon opens it in a menu (BuilderListMenu, D218).
export const BuilderTicketList = () => {
  const { t } = useTranslation('builder');
  const [params] = useSearchParams();
  const status = statusOf(params.get(STATUS_PARAM));
  const lists = useBuilderTicketLists();
  const selectedId = useMatch(patternInShownTenant(BUILDER_TICKET_ROUTE))?.params.id ?? null;
  const search = listSearchOf(params);
  return (
    <nav
      aria-label={t('list.title')}
      className="flex flex-1 flex-col group-data-[collapsible=icon]:hidden"
    >
      <NeedsYouAnnouncer active={lists.active.data} />
      <SidebarGroup>
        <SidebarGroupLabel>{t('list.title')}</SidebarGroupLabel>
        <StatusMenu status={status} lists={lists} />
        <SidebarGroupContent>
          <Async
            query={lists[status]}
            loading={<ListSkeleton />}
            isEmpty={(list) => list.length === 0}
            empty={<p className="px-2 py-1 text-xs text-text-3">{t(LIST_EMPTY[status])}</p>}
          >
            {(list) =>
              ticketGroupsOf(status, list).map((view) => (
                <TicketGroupRows
                  key={view.group}
                  view={view}
                  status={status}
                  selectedId={selectedId}
                  search={search}
                />
              ))
            }
          </Async>
        </SidebarGroupContent>
      </SidebarGroup>
      <div className="sticky bottom-0 mt-auto bg-sidebar p-2">
        <Button asChild variant="outline" className="w-full">
          <Link to={inShownTenant(BUILDER_START_PATH)}>{t('list.startWorkflow')}</Link>
        </Button>
      </div>
    </nav>
  );
};
