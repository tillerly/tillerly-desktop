import { useTranslation } from 'react-i18next';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@tillerly/ui/atoms/table';
import { NUMERIC_COLUMN } from '@tillerly/ui/molecules/numeric-column';
import { bucketLabel, pointsOf, previousSeriesOf } from '../chart-data';
import { formatFigure, type OutcomeMetric } from '../metrics';
import type { OutcomesView } from '@tillerly/contracts/outcomes/outcomes.types';

interface OutcomePointsTableProps {
  view: OutcomesView;
  metric: OutcomeMetric;
  previous: boolean;
}

// The chart's points as rows: each bucket's figure, and the previous period's when asked.
export const OutcomePointsTable = ({ view, metric, previous }: OutcomePointsTableProps) => {
  const { t } = useTranslation('outcomes');
  const points = pointsOf(view, metric);
  const columns = previousSeriesOf(previous);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('chart.columns.bucket')}</TableHead>
          <TableHead className={NUMERIC_COLUMN}>{t('chart.columns.value')}</TableHead>
          {columns.map((column) => (
            <TableHead key={column} className={NUMERIC_COLUMN}>
              {t('chart.columns.previous')}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {points.map((point) => (
          <TableRow key={point.start}>
            <TableCell>{bucketLabel(point.start, view.bucket)}</TableCell>
            <TableCell className={NUMERIC_COLUMN}>{formatFigure(metric, point.value)}</TableCell>
            {columns.map((column) => (
              <TableCell key={column} className={NUMERIC_COLUMN}>
                {formatFigure(metric, point.previous)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
