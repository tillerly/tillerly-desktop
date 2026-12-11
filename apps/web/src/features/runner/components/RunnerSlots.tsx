import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { AGENT_GLYPH, agentLineOf, type AgentRow } from '@/features/delivery';
import { cn } from '@tillerly/ui/lib/utils';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SlotsAsync } from './SlotsAsync';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const ROW = 'grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-4 rounded-md px-3 py-2 text-sm';

// A slot's name and what it does now.
const RowText = ({ row }: { row: AgentRow }) => (
  <>
    <span className="flex items-center gap-2 font-medium">
      <StatusGlyph state={AGENT_GLYPH[row.doing]} />
      {row.name}
    </span>
    <span className="truncate text-text-2">{agentLineOf(row, Date.now())}</span>
  </>
);

// A slot: a link to its session or to what it asks; its words alone when it is free.
const SlotRow = ({ row }: { row: AgentRow }) => {
  if (row.to === null) {
    return (
      <li className={ROW}>
        <RowText row={row} />
      </li>
    );
  }
  return (
    <li>
      <Link
        to={inShownTenant(row.to)}
        className={cn(
          ROW,
          'hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        )}
      >
        <RowText row={row} />
      </Link>
    </li>
  );
};

// The slots of the member's Runner: each agent's, what it does now, a link to its session —
// the rows of Work's Agents.
export const RunnerSlots = () => {
  const { t } = useTranslation('runner');
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h2 id={id} className="px-3 text-xs text-text-3">
        {t('slots.title')}
      </h2>
      <SlotsAsync loading={<Skeleton className="h-24" />}>
        {({ rows }) => (
          <ul className="flex flex-col border-t border-row-border pt-1">
            {rows.map((row) => (
              <SlotRow key={row.id} row={row} />
            ))}
          </ul>
        )}
      </SlotsAsync>
    </section>
  );
};
