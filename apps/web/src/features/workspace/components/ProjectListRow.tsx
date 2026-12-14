import type { ConnectorRole } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { Switch } from '@tillerly/ui/atoms/switch';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { enabledBody } from '../form';
import { BRANCH_LINE, DOCUMENTATION_CELL, LOGS_CELL, ROLE_LABEL, TICKETS_CELL } from '../labels';
import { projectPath } from '@/lib/pages/paths/workspace';
import {
  branchLineOf,
  canSwitch,
  documentationCellOf,
  logsCellOf,
  ticketsCellOf,
  type CellMark,
} from '../project-row';
import {
  CELL_GLYPH,
  CELL_TONE,
  PROJECT_NAME_CELL,
  PROJECT_ROLE_CELL,
  PROJECT_ROLE_NAME,
  PROJECT_ROW_GRID,
  PROJECT_SWITCH_CELL,
} from '../project-rows';
import { useUpdateProject } from '../queries';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const MarkGlyph = ({ mark }: { mark: CellMark }) => {
  const state = CELL_GLYPH[mark];
  if (state === null) {
    return null;
  }
  return <StatusGlyph state={state} />;
};

interface RoleCellProps {
  role: ConnectorRole;
  mark: CellMark;
  children: ReactNode;
}

// A connector of the project, in its role's column: its role named before it below the grid and to
// a screen reader; grey when not set, its glyph when it needs the member.
const RoleCell = ({ role, mark, children }: RoleCellProps) => {
  const { t } = useTranslation('workspace');
  return (
    <span className={cn(PROJECT_ROLE_CELL, CELL_TONE[mark])}>
      <span className={PROJECT_ROLE_NAME}>{t(ROLE_LABEL[role])}</span>
      <MarkGlyph mark={mark} />
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
};

interface ProjectListRowProps {
  project: ProjectView;
  // Every project: whether its filter reads the tickets of another.
  projects: readonly ProjectView[];
  selected: boolean;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// One project: the switch that enables it, saved at once, the row owning the write and saying
// its refusal; its name and base branch, a link that configures it in the detail pane; its connector
// of each role. One that left the folder is grey.
export const ProjectListRow = ({ project, projects, selected, onChoose }: ProjectListRowProps) => {
  const { t } = useTranslation('workspace');
  const enable = useUpdateProject();
  const branch = branchLineOf(project);
  const tickets = ticketsCellOf(project, projects);
  const ticketsCell = TICKETS_CELL[tickets.cell];
  const documentation = documentationCellOf(project);
  const documentationCell = DOCUMENTATION_CELL[documentation.cell];
  const logs = logsCellOf(project);
  const logsCell = LOGS_CELL[logs.cell];
  return (
    <li
      aria-label={project.name}
      className={cn(PROJECT_ROW_GRID, selected && SELECTED_ROW, !project.present && 'text-text-3')}
    >
      <span className={PROJECT_SWITCH_CELL}>
        <Switch
          checked={project.enabled}
          disabled={!canSwitch(project) || enable.isPending}
          aria-label={t('project.enable', { name: project.name })}
          onCheckedChange={(enabled) =>
            enable.mutate({ id: project.id, body: enabledBody(enabled) })
          }
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <Link
          to={inShownTenant(projectPath(project.id))}
          onClick={onChoose}
          aria-current={selected ? 'page' : undefined}
          className={PROJECT_NAME_CELL}
        >
          <span className="truncate font-medium">{project.name}</span>
          <span className="truncate font-mono text-2xs text-text-3">
            {t(BRANCH_LINE[branch.line], { name: branch.name })}
          </span>
        </Link>
        <span className="relative z-10">
          <ErrorNotice error={enable.error} />
        </span>
      </span>
      <RoleCell role="tickets" mark={ticketsCell.mark}>
        {t(ticketsCell.label, tickets.values)}
      </RoleCell>
      <RoleCell role="documentation" mark={documentationCell.mark}>
        {t(documentationCell.label, { name: documentation.name })}
      </RoleCell>
      <RoleCell role="logs" mark={logsCell.mark}>
        {t(logsCell.label, { name: logs.name })}
      </RoleCell>
    </li>
  );
};
