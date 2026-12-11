import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useFollowEnd } from '@/lib/layout/use-follow-end';
import { ToggleGroup, ToggleGroupItem } from '@tillerly/ui/atoms/toggle-group';
import { SwitchField } from '@tillerly/ui/molecules/SwitchField';
import { Async } from '@tillerly/ui/organisms/Async';
import {
  filterCountOf,
  filteredLines,
  isCounted,
  LOG_FILTER_LABEL,
  LOG_FILTERS,
  logFilterOf,
  oneLogFilterOf,
  withLogFilter,
  type LogFilter,
} from '../log-filter';
import { useRunLog } from '../queries';
import { lineCountKey } from '../run-log';
import { LogLine } from './LogLine';
import type { RunDetailView, RunLogView } from '@tillerly/contracts/runs/views/views.types';

interface BarProps {
  lines: readonly RunLogView[];
  live: boolean;
  follow: boolean;
  onFollow: (follow: boolean) => void;
}

// How many lines a filter keeps, beside its name; every line is counted on the right already.
const FilterCount = ({ lines, filter }: { lines: readonly RunLogView[]; filter: LogFilter }) => {
  if (!isCounted(filter)) {
    return null;
  }
  return <span className="font-mono text-xs text-text-3">{filterCountOf(lines, filter)}</span>;
};

// Above the log: the filter of its lines (in the URL), how many there are, and Follow the end.
const LogBar = ({ lines, live, follow, onFollow }: BarProps) => {
  const { t } = useTranslation('runs');
  const [params, setParams] = useSearchParams();
  const filter = logFilterOf(params);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-2">
      <ToggleGroup
        type="single"
        size="sm"
        aria-label={t('log.filter.label')}
        value={filter}
        onValueChange={(value) =>
          setParams(withLogFilter(params, oneLogFilterOf(value, filter)), { replace: true })
        }
      >
        {LOG_FILTERS.map((option) => (
          <ToggleGroupItem key={option} value={option} className="gap-1.5">
            {t(LOG_FILTER_LABEL[option])}
            <FilterCount lines={lines} filter={option} />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="flex items-center gap-4">
        <span className="font-mono text-xs text-text-3">
          {t(lineCountKey(live), { count: lines.length })}
        </span>
        <SwitchField label={t('log.follow')} checked={follow} onCheckedChange={onFollow} />
      </div>
    </div>
  );
};

// The lines the filter keeps; what an empty log or an empty filter says.
const LogLines = ({ lines, filter }: { lines: readonly RunLogView[]; filter: LogFilter }) => {
  const { t } = useTranslation('runs');
  if (lines.length === 0) {
    return <p className="px-3 text-sm text-text-3">{t('log.empty')}</p>;
  }
  const shown = filteredLines(lines, filter);
  if (shown.length === 0) {
    return <p className="px-3 text-sm text-text-3">{t('log.noneShown')}</p>;
  }
  return (
    <>
      {shown.map((line) => (
        <LogLine key={line.seq} line={line} />
      ))}
    </>
  );
};

const FollowedLines = ({ lines, live }: { lines: readonly RunLogView[]; live: boolean }) => {
  const [params] = useSearchParams();
  const [follow, setFollow] = useState(true);
  const box = useFollowEnd<HTMLDivElement>({ follow, content: lines });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <LogBar lines={lines} live={live} follow={follow} onFollow={setFollow} />
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <LogLines lines={lines} filter={logFilterOf(params)} />
      </div>
    </div>
  );
};

// The log of a session (06-run), read while it is live and once more when it ends, filling the main
// pane under its header; it follows the end unless the member turns that off to read back.
export const RunLog = ({ run, live }: { run: Pick<RunDetailView, 'id'>; live: boolean }) => {
  const log = useRunLog({ id: run.id, live });
  return <Async query={log}>{(lines) => <FollowedLines lines={lines} live={live} />}</Async>;
};
