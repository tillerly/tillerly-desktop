import { logsQuerySchema } from '@tillerly/contracts/runs/views/views.validators';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { GroupKey } from '@/lib/i18n/keys';
import type { RunsKey } from './labels';
import type { RunDetailView, RunLogView } from '@tillerly/contracts/runs/views/views.types';

// A session's log as its page reads it: page after page of lines until a page is not full, their
// count and their time, and why a log is gone (D119).
//
// The lines of one request: the page the API answers when it is not told otherwise. A long session
// has several thousands. Read from the contract's schema, which is where the API states it.
export const LOG_PAGE_SIZE = logsQuerySchema.parse({}).limit;

// The sequence number after which the next lines are asked: 0 before any line.
export const lastSeqOf = (lines: readonly RunLogView[]): number => lines.at(-1)?.seq ?? 0;

interface ReadLinesAfter {
  // The lines read so far.
  lines: readonly RunLogView[];
  // One request: the lines after a sequence number, at most LOG_PAGE_SIZE of them.
  readPage: (afterSeq: number) => Promise<RunLogView[]>;
}

// The lines read so far followed by every line after them, page after page until a page is not
// full: the end of the log, for now.
export const readLinesAfter = async ({
  lines,
  readPage,
}: ReadLinesAfter): Promise<RunLogView[]> => {
  const page = await readPage(lastSeqOf(lines));
  const read = lines.concat(page);
  return page.length < LOG_PAGE_SIZE ? read : readLinesAfter({ lines: read, readPage });
};

// The count above the log says when it is still following the session. Both are plurals of
// `count`: the narrow type lets t() check that.
export const lineCountKey = (live: boolean): Extract<RunsKey, 'log.lines' | 'log.linesLive'> =>
  live ? 'log.linesLive' : 'log.lines';

// The log reads like a terminal: hours, minutes and seconds, in 24 hours.
const LOG_TIME_LOCALE = 'en-GB';

export const logTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString(LOG_TIME_LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

// Why a session's log is gone (D119): its tenant's log retention, or its triage removed from the
// Triage page, which deletes the log with it.
export type LogGone = 'expired' | 'removed';

// The sentence of each, under the Log card's title, with the day it went, by the kind of the tenant
// shown (D174): the retention is the organization's, or in a person's own tenant theirs.
export const LOG_GONE: Record<LogGone, Record<TenantKind, GroupKey<'runs', 'log'>>> = {
  expired: { organization: 'log.expired.organization', personal: 'log.expired.personal' },
  removed: { organization: 'log.removed', personal: 'log.removed' },
};

// Whether a session's log is gone, and why; null while it is there.
export const logGoneOf = ({
  logRemovedAt,
  removedAt,
}: Pick<RunDetailView, 'logRemovedAt' | 'removedAt'>): LogGone | null => {
  if (logRemovedAt === null) {
    return null;
  }
  return removedAt === null ? 'expired' : 'removed';
};
