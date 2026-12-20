import { useTranslation } from 'react-i18next';
import { Link, NavLink, useSearchParams } from 'react-router';
import { DropdownMenuItem, DropdownMenuSeparator } from '@tillerly/ui/atoms/dropdown-menu';
import { Async } from '@tillerly/ui/organisms/Async';
import {
  ListMenuContent,
  ListMenuGroup,
  ListMenuNote,
  ListMenuRow,
  ListMenuSkeleton,
} from '@tillerly/ui/organisms/ListMenu';
import { BUILDER_START_PATH, builderTicketPath } from '@/lib/pages/paths/builder';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import { useBuilderTicketLists } from '../queries';
import { groupHeadingOf, ticketGroupsOf } from '../ticket-groups';
import { LIST_EMPTY, listSearchOf, STATUS_PARAM, statusOf } from '../ticket-list';
import { TicketLines } from './BuilderTicketList';

// The Builder's list in a menu, the sidebar collapsed to its icons (D218): the Builder tickets the
// list shows — the active ones unless the URL asks for the done or the declined — in its groups, each
// a link to its ticket's page, every row of a group; Start Workflow. Which tickets it shows is chosen
// in the open sidebar only: the filter stays out of the menu. The list's own queries.
export const BuilderListMenu = () => {
  const { t } = useTranslation('builder');
  const [params] = useSearchParams();
  const status = statusOf(params.get(STATUS_PARAM));
  const lists = useBuilderTicketLists();
  const search = listSearchOf(params);
  return (
    <ListMenuContent title={t('list.title')}>
      <Async
        query={lists[status]}
        loading={<ListMenuSkeleton />}
        isEmpty={(list) => list.length === 0}
        empty={<ListMenuNote>{t(LIST_EMPTY[status])}</ListMenuNote>}
      >
        {(list) =>
          ticketGroupsOf(status, list).map((view) => (
            <ListMenuGroup
              key={view.group}
              title={t(groupHeadingOf(view.group, status))}
              size={view.tickets.length}
            >
              {view.tickets.map((ticket) => (
                <ListMenuRow key={ticket.id}>
                  <NavLink to={inShownTenant({ pathname: builderTicketPath(ticket.id), search })}>
                    <TicketLines ticket={ticket} group={view.group} />
                  </NavLink>
                </ListMenuRow>
              ))}
            </ListMenuGroup>
          ))
        }
      </Async>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link to={inShownTenant(BUILDER_START_PATH)}>{t('list.startWorkflow')}</Link>
      </DropdownMenuItem>
    </ListMenuContent>
  );
};
