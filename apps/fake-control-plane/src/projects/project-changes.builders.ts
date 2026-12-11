import type { RowsUtils } from '../common/utils/rows.utils';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type {
  ActiveTriageView,
  ProjectConnectionsBody,
  ProjectView,
  UpdateProjectBody,
} from '@tillerly/contracts/projects/projects.types';
import type { ProjectsBuilders } from './projects.builders';
import type { TicketsSite } from './projects.interface';
import type { ConnectorLookup } from '../connectors/connectors.types';

// A project changed, every field written: by its PATCH — each field given replaces its own, null
// clears it, one left out is kept (updateProjectBodySchema) —, or by a triage queued on it.
export class ProjectChangesBuilders {
  constructor(
    private readonly projects: ProjectsBuilders,
    private readonly rows: RowsUtils,
  ) {}

  patched(
    project: ProjectView,
    body: UpdateProjectBody,
    connectorOf: ConnectorLookup,
  ): ProjectView {
    const chosen = this.rows.patched(body.chosenBaseBranch, project.chosenBaseBranch);
    return {
      id: project.id,
      name: project.name,
      path: project.path,
      remoteUrl: project.remoteUrl,
      codeHostRepo: project.codeHostRepo,
      baseBranch: chosen ?? project.detectedBaseBranch,
      detectedBaseBranch: project.detectedBaseBranch,
      chosenBaseBranch: chosen,
      enabled: body.enabled ?? project.enabled,
      present: project.present,
      connectors: this.connectorsOf(project, body.connectors ?? {}, connectorOf),
      triage: this.triageOf(project.triage, body.triage),
      followComments: body.followComments ?? project.followComments,
      openTickets: project.openTickets,
      openHumanActions: project.openHumanActions,
    };
  }

  // The member's triage schedule given replaces theirs; its window left out is kept.
  private triageOf(
    triage: ProjectView['triage'],
    body: UpdateProjectBody['triage'],
  ): ProjectView['triage'] {
    return {
      everyHours: body === undefined ? triage.everyHours : body.everyHours,
      maxWindowHours: body?.maxWindowHours ?? triage.maxWindowHours,
      nextRunAt: triage.nextRunAt,
      lastRunAt: triage.lastRunAt,
      active: triage.active,
    };
  }

  // The project with the triage queued on it now (POST /api/tenants/:tenantId/projects/:id/triage).
  withActiveTriage(project: ProjectView, active: ActiveTriageView): ProjectView {
    return {
      id: project.id,
      name: project.name,
      path: project.path,
      remoteUrl: project.remoteUrl,
      codeHostRepo: project.codeHostRepo,
      baseBranch: project.baseBranch,
      detectedBaseBranch: project.detectedBaseBranch,
      chosenBaseBranch: project.chosenBaseBranch,
      enabled: project.enabled,
      present: project.present,
      connectors: project.connectors,
      triage: {
        everyHours: project.triage.everyHours,
        maxWindowHours: project.triage.maxWindowHours,
        nextRunAt: project.triage.nextRunAt,
        lastRunAt: project.triage.lastRunAt,
        active,
      },
      followComments: project.followComments,
      openTickets: project.openTickets,
      openHumanActions: project.openHumanActions,
    };
  }

  private connectorsOf(
    project: ProjectView,
    body: ProjectConnectionsBody,
    connectorOf: ConnectorLookup,
  ): ProjectView['connectors'] {
    return {
      tickets:
        body.tickets === undefined
          ? project.connectors.tickets
          : body.tickets && this.ticketsOf(connectorOf(body.tickets.connectorId), body.tickets),
      documentation:
        body.documentation === undefined
          ? project.connectors.documentation
          : body.documentation && {
              connectorId: body.documentation.connectorId,
              connectorKey: connectorOf(body.documentation.connectorId).key,
              name: connectorOf(body.documentation.connectorId).name,
              adrLocation: body.documentation.adrLocation,
              domainLocation: body.documentation.domainLocation,
            },
      logs:
        body.logs === undefined
          ? project.connectors.logs
          : body.logs && this.projects.connection(connectorOf(body.logs.connectorId)),
    };
  }

  private ticketsOf(
    connector: ConnectorView,
    tickets: Pick<TicketsSite, 'projectKey' | 'label'>,
  ): ProjectView['connectors']['tickets'] {
    return this.projects.tickets({
      id: connector.id,
      key: connector.key,
      name: connector.name,
      tracker: connector.tracker,
      siteUrl: connector.siteUrl,
      projectKey: tickets.projectKey,
      label: tickets.label,
    });
  }
}
