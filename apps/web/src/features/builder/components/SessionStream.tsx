import type { BuilderStep } from '@tillerly/contracts/builder/builder.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTenantKind } from '@/features/members';
import { isActiveRun, logGoneOf, logTime, useRun, useRunLog } from '@/features/runs';
import { useFollowEnd } from '@/lib/layout/use-follow-end';
import { cn } from '@tillerly/ui/lib/utils';
import { Async } from '@tillerly/ui/organisms/Async';
import { STEP_LABEL, STREAM_GONE } from '../labels';
import { isAtEnd, STREAM_KIND, streamLinesOf, type StreamLine } from '../ticket-stream';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';

const QUIET = 'px-6 py-4 text-sm text-text-3';

const StreamRow = ({ line }: { line: StreamLine }) => {
  const kind = STREAM_KIND[line.kind];
  return (
    <li className="flex items-center gap-3 py-1 text-sm">
      <span className="w-16 shrink-0 font-mono text-xs text-text-3">{logTime(line.at)}</span>
      <kind.icon aria-hidden="true" className="size-3.5 shrink-0 text-text-3" />
      <span className={cn('min-w-0 flex-1 truncate', kind.className)}>{line.text}</span>
    </li>
  );
};

interface RowsProps {
  lines: StreamLine[];
  live: boolean;
  step: BuilderStep;
}

// The rows, which follow the end of a live session while the member reads it there; scrolled up to
// read back, they stay put.
const StreamRows = ({ lines, live, step }: RowsProps) => {
  const { t } = useTranslation('builder');
  const [atEnd, setAtEnd] = useState(true);
  const box = useFollowEnd<HTMLOListElement>({ follow: live && atEnd, content: lines.length });
  return (
    <ol
      ref={box}
      aria-label={t('stream.label', { step: t(STEP_LABEL[step]) })}
      onScroll={(event) => setAtEnd(isAtEnd(event.currentTarget))}
      className="h-full overflow-y-auto px-6 py-3"
    >
      {lines.map((line) => (
        <StreamRow key={line.seq} line={line} />
      ))}
    </ol>
  );
};

// The log of the session, read while it is live; condensed to what it did.
const SessionLog = ({ run, step }: { run: RunDetailView; step: BuilderStep }) => {
  const { t } = useTranslation('builder');
  const live = isActiveRun(run.status);
  const log = useRunLog({ id: run.id, live });
  return (
    <Async
      query={log}
      isEmpty={(lines) => streamLinesOf(lines).length === 0}
      empty={<p className={QUIET}>{t('stream.empty')}</p>}
    >
      {(lines) => <StreamRows lines={streamLinesOf(lines)} live={live} step={step} />}
    </Async>
  );
};

// A session whose log its tenant's retention deleted (D119) says so, in the words of the tenant's kind
// (D174); its facts stay on the Run tab.
const SessionOrGone = ({ run, step }: { run: RunDetailView; step: BuilderStep }) => {
  const { t } = useTranslation('builder');
  const kind = useTenantKind();
  if (logGoneOf(run) !== null) {
    return <p className={QUIET}>{t(STREAM_GONE[kind])}</p>;
  }
  return <SessionLog run={run} step={step} />;
};

// What the session of a Step did: its log, condensed — one row per message, tool call,
// failure and result —, the whole of it on the run's page.
export const SessionStream = ({ runId, step }: { runId: string; step: BuilderStep }) => {
  const run = useRun(runId);
  return <Async query={run}>{(data) => <SessionOrGone run={data} step={step} />}</Async>;
};
