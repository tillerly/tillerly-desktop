import type { LogKind } from '@tillerly/runner/protocol/runs/runs.types';
import { oneOf } from '@tillerly/ui/lib/form/form';
import type { RunsKey } from './labels';
import type { RunLogView } from '@tillerly/contracts/runs/views/views.types';

// The filter of a session's log (06-run): every line, the tool calls, or the failures — a tool's
// error and the harness's errors. In the URL, so that a reload or a link keeps it.
export type LogFilter = 'all' | 'tools' | 'failures';

export const LOG_FILTERS: readonly LogFilter[] = ['all', 'tools', 'failures'];

export const LOG_FILTER_PARAM = 'lines';

const ALL: LogFilter = 'all';

export const logFilterOf = (params: URLSearchParams): LogFilter =>
  oneOf(LOG_FILTERS, params.get(LOG_FILTER_PARAM)) ?? ALL;

// The filter a toggle names: pressing the one on turns none on, and keeps it.
export const oneLogFilterOf = (value: string, current: LogFilter): LogFilter =>
  oneOf(LOG_FILTERS, value) ?? current;

// Every line left out, the parameter with it.
export const withLogFilter = (params: URLSearchParams, filter: LogFilter): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.delete(LOG_FILTER_PARAM);
  if (filter !== ALL) {
    next.set(LOG_FILTER_PARAM, filter);
  }
  return next;
};

// The kinds of line each filter keeps; every line for all.
const KINDS: Record<Exclude<LogFilter, 'all'>, readonly LogKind[]> = {
  tools: ['tool'],
  failures: ['tool_error', 'stderr'],
};

const keeps = (filter: LogFilter, line: Pick<RunLogView, 'kind'>): boolean =>
  filter === ALL || KINDS[filter].includes(line.kind);

export const filteredLines = <L extends Pick<RunLogView, 'kind'>>(
  lines: readonly L[],
  filter: LogFilter,
): L[] => lines.filter((line) => keeps(filter, line));

// How many lines each filter keeps, said beside the tool calls and the failures.
export const filterCountOf = (lines: readonly Pick<RunLogView, 'kind'>[], filter: LogFilter) =>
  filteredLines(lines, filter).length;

export const LOG_FILTER_LABEL: Record<LogFilter, RunsKey> = {
  all: 'log.filter.all',
  tools: 'log.filter.tools',
  failures: 'log.filter.failures',
};

// The filter that has no count beside it: every line is counted by the line count already.
export const isCounted = (filter: LogFilter): boolean => filter !== ALL;
