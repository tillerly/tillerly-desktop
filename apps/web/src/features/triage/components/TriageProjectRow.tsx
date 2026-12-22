import { EllipsisIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { runPath } from '@/lib/pages/paths/runs';
import { relative } from '@tillerly/ui/lib/format/format';
import { viewOf, type KindProps, type KindViews } from '@/lib/kind-views';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { NOW_LABEL } from '../labels';
import {
  logsLineOf,
  NOW_GLYPH,
  readsLogs,
  triageNowOf,
  type LogsLine,
  type TriageNow,
} from '../triage-projects';
import { PROJECT_MENU_CELL, PROJECT_NAME_CELL, PROJECT_ROW_GRID } from '../triage-rows';
import { ScheduleToggle } from './ScheduleToggle';
import { WindowDialog } from './WindowDialog';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

type LogsProps<K extends LogsLine['kind']> = KindProps<LogsLine, K, object, 'line'>;

const Logs = ({ line }: LogsProps<'logs'>) => {
  const { t } = useTranslation('triage');
  return <>{t('projects.logs', { name: line.name })}</>;
};

const NoLogs = () => {
  const { t } = useTranslation('triage');
  return <>{t('projects.noLogs')}</>;
};

const LogsNotChecked = ({ line }: LogsProps<'logsNotChecked'>) => {
  const { t } = useTranslation('triage');
  return <>{t('projects.logsNotChecked', { name: line.name })}</>;
};

const LOGS_VIEW: KindViews<LogsLine, object, 'line'> = {
  logs: Logs,
  logsNotChecked: LogsNotChecked,
  none: NoLogs,
};

type NowProps<K extends TriageNow['kind']> = KindProps<TriageNow, K, object, 'now'>;

const Quiet = ({ now }: NowProps<'idle' | 'noLogs'>) => {
  const { t } = useTranslation('triage');
  return <span className="text-text-3">{t(NOW_LABEL[now.kind])}</span>;
};

// The triage queued or running, in its own words: a link to its session.
const Active = ({ now }: NowProps<'queued' | 'running'>) => {
  const { t } = useTranslation('triage');
  return (
    <Link to={inShownTenant(runPath(now.runId))} className="truncate hover:underline">
      {t(NOW_LABEL[now.kind], { time: relative(now.since) })}
    </Link>
  );
};

const NOW_VIEW: KindViews<TriageNow, object, 'now'> = {
  noLogs: Quiet,
  idle: Quiet,
  queued: Active,
  running: Active,
};

const NowGlyph = ({ now }: { now: TriageNow }) => {
  const state = NOW_GLYPH[now.kind];
  if (state === null) {
    return null;
  }
  return <StatusGlyph state={state} />;
};

// How far back its triage reads, in its menu: only for a project a triage can read.
const RowMenu = ({ project }: { project: ProjectView }) => {
  const { t } = useTranslation('triage');
  const [choosing, setChoosing] = useState(false);
  if (!readsLogs(project)) {
    return null;
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('projects.menu', { name: project.name })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setChoosing(true)}>
            {t('projects.window')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <WindowDialog project={project} open={choosing} onOpenChange={setChoosing} />
    </>
  );
};

// One enabled project: its name and the connector its errors are read in, the member's
// schedule of it, its triage now, and How far back in its menu. Without logs, its schedule is
// disabled and its line says why; a Logs connector never tested, that it is not checked yet.
export const TriageProjectRow = ({
  project,
  notChecked,
}: {
  project: ProjectView;
  notChecked: ReadonlySet<string>;
}) => {
  const line = logsLineOf(project, notChecked);
  const Line = viewOf(LOGS_VIEW, line);
  const now = triageNowOf(project);
  const Now = viewOf(NOW_VIEW, now);
  return (
    <li aria-label={project.name} className={PROJECT_ROW_GRID}>
      <span className={PROJECT_NAME_CELL}>
        <span className="truncate font-medium">{project.name}</span>
        <span className="truncate text-xs text-text-3">
          <Line line={line} />
        </span>
      </span>
      <ScheduleToggle project={project} />
      <span className="flex min-w-0 items-center gap-2 text-sm">
        <NowGlyph now={now} />
        <Now now={now} />
      </span>
      <span className={PROJECT_MENU_CELL}>
        <RowMenu project={project} />
      </span>
    </li>
  );
};
