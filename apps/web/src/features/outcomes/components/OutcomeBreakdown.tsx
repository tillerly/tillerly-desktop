import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@tillerly/ui/atoms/table';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { columnClassOf } from '@tillerly/ui/organisms/columns';
import {
  ariaSortOf,
  BREAKDOWN_METRICS,
  breakdownColumnOf,
  breakdownKindOf,
  DEFAULT_SORT,
  sortAfter,
  sortedRows,
} from '../breakdown';
import { figureOf, formatFigure } from '../metrics';
import { outcomesPathOf } from '@/lib/pages/paths/outcomes';
import { paramsWithScope, type OutcomesSearch } from '../search';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface OutcomeBreakdownProps {
  view: OutcomesView;
  search: OutcomesSearch;
}

// The breakdown under the chart: the organization's by team, a team's by member, sortable by
// each figure, a row opening its scope over the same period. None for a member.
export const OutcomeBreakdown = ({ view, search }: OutcomeBreakdownProps) => {
  const { t } = useTranslation('outcomes');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const kind = breakdownKindOf(view.subject.kind);
  if (kind === null || view.breakdown.length === 0) {
    return null;
  }
  const SortIcon = sort.descending ? ArrowDownIcon : ArrowUpIcon;
  return (
    <section aria-labelledby="outcomes-breakdown" className="flex flex-col gap-2">
      <h2 id="outcomes-breakdown" className="text-sm font-medium">
        {t(`breakdown.${kind}`)}
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('breakdown.name')}</TableHead>
            {BREAKDOWN_METRICS.map((metric) => (
              <TableHead
                key={metric}
                aria-sort={ariaSortOf(sort, metric)}
                className={columnClassOf(breakdownColumnOf(metric))}
              >
                <Button
                  variant="ghost"
                  size="xs"
                  className="-mr-2"
                  onClick={() => setSort(sortAfter(sort, metric))}
                >
                  {t(`breakdown.columns.${metric}`)}
                  <SortIcon aria-hidden className={cn(sort.metric !== metric && 'invisible')} />
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedRows(view.breakdown, sort).map((row) => (
            <TableRow key={row.subject.id}>
              <TableCell>
                <Link
                  className={linkClassName}
                  to={inShownTenant(
                    outcomesPathOf(paramsWithScope(search, row.subject.kind, row.subject.id)),
                  )}
                >
                  {row.subject.name ?? row.subject.id}
                </Link>
              </TableCell>
              {BREAKDOWN_METRICS.map((metric) => (
                <TableCell key={metric} className={columnClassOf(breakdownColumnOf(metric))}>
                  {formatFigure(metric, figureOf(metric, row.figures))}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
};
