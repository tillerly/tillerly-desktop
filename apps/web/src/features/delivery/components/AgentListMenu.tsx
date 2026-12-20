import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  ListMenuContent,
  ListMenuRow,
  ListMenuSkeleton,
  ListMenuText,
} from '@tillerly/ui/organisms/ListMenu';
import { inShownTenant } from '@/lib/pages/tenant-paths';
import type { AgentRow } from '../agents';
import { AgentLines, AgentRows } from './AgentList';

// A slot in the menu: a link to its session or to what it asks; its words alone when it is free, as
// the list draws it — an item still, which the arrows reach and a screen reader reads.
const AgentMenuRow = ({ row }: { row: AgentRow }) => {
  if (row.to === null) {
    return (
      <ListMenuText>
        <AgentLines row={row} />
      </ListMenuText>
    );
  }
  return (
    <ListMenuRow>
      <Link to={inShownTenant(row.to)}>
        <AgentLines row={row} />
      </Link>
    </ListMenuRow>
  );
};

// Work's list in a menu, the sidebar collapsed to its icons (D218): the Agents, one row per slot of the
// member's Runner, what it does now. The list's own queries: the same reads, at the same pace.
export const AgentListMenu = () => {
  const { t } = useTranslation('delivery');
  return (
    <ListMenuContent title={t('agents.title')}>
      <AgentRows loading={<ListMenuSkeleton />}>
        {(rows) => rows.map((row) => <AgentMenuRow key={row.id} row={row} />)}
      </AgentRows>
    </ListMenuContent>
  );
};
