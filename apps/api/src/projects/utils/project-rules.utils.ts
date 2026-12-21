import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { ConnectorNotFound } from '../../connectors/connectors.errors';
import {
  ConnectorDoesNotFillRole,
  ProjectMissing,
  ProjectsFromCodeHost,
  ProjectsFromFolder,
  TriageNeedsLogs,
} from '../projects.errors';
import type {
  ChosenConnection,
  ProjectChangeFacts,
  ProjectChangeInput,
} from '../projects.interface';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import { ScheduleUtils } from '../../triage-schedules/utils/schedule.utils';
import type { SourceRefusals } from '../projects-internal.interface';
import type { SourceAct } from '../projects-internal.types';
import type { CredentialedCodeHost } from '../../connectors/code-hosts/code-hosts.interface';
import type { CodeHostChoiceState } from '../../connectors/code-hosts/code-hosts.types';
import type { ConnectorView } from '../../connectors/connectors.types';

// The rules of a change of a project, in the order they are told: the first that does not hold is
// the refusal.
const CHANGE_RULES: readonly Rule<ProjectChangeFacts, DomainError>[] = [
  {
    holds: ({ project, enabling }) => !enabling || project.present,
    refusal: ({ project }) => new ProjectMissing(project.name),
  },
  {
    holds: ({ chosen }) => chosen.every((choice) => choice.connector !== null),
    refusal: ({ chosen }) =>
      new ConnectorNotFound(chosen.find((choice) => choice.connector === null)?.connectorId ?? ''),
  },
  {
    holds: ({ chosen }) => chosen.every((choice) => fillsItsRole(choice)),
    refusal: ({ chosen }) => {
      const wrong = chosen.find((choice) => !fillsItsRole(choice));
      return new ConnectorDoesNotFillRole(wrong?.connector?.name ?? '', wrong?.role ?? '');
    },
  },
  {
    holds: ({ triageOn, hasLogs }) => !triageOn || hasLogs,
    refusal: ({ project }) => new TriageNeedsLogs(project.name),
  },
];

// What each source of the member's projects refuses: a member of the code host is not scanned,
// one of the folder imports nothing.
const SOURCE_REFUSALS: Record<ProjectsSource, SourceRefusals> = {
  folder: { scan: () => null, import: () => new ProjectsFromFolder() },
  code_host: { scan: () => new ProjectsFromCodeHost(), import: () => null },
};

// How a code host's last connection test went, for an import (D229), the first row that holds: a
// credential expired, or a test that refused it or could not read with it, failed; a test that passed
// worked; else none ran yet, untested.
const CHOICE_STATES: readonly {
  holds: (connector: ConnectorView) => boolean;
  state: CodeHostChoiceState;
}[] = [
  { holds: ({ credential }) => credential?.expiry.state === 'expired', state: 'failing' },
  {
    holds: ({ status, credential }) => status === 'error' || credential?.status === 'error',
    state: 'failing',
  },
  { holds: ({ status }) => status === 'ok', state: 'working' },
];

const fillsItsRole = ({ connector, role }: ChosenConnection): boolean =>
  Boolean(connector?.roles.includes(role));

// The rules of a project's change and of its source: the facts of a change once made (`factsOf`),
// its first refusal (`changeRefusal`, the table `CHANGE_RULES`), what each source of the member's
// projects refuses (`sourceRefusal`, the table `SOURCE_REFUSALS`), and the connectors an import can
// read with (`credentialedCodeHosts`).
@Injectable()
export class ProjectRulesUtils {
  // The member's connectors an import can read with — every one holding a credential of theirs —, each
  // with how its last test went (CHOICE_STATES): the import opens on one that works or was never
  // tested, and offers the others, so that a failing code host hides none and can still be read (D229).
  credentialedCodeHosts(connectors: readonly ConnectorView[]): CredentialedCodeHost[] {
    return connectors
      .filter(({ credential }) => credential !== null)
      .map((connector) => ({
        key: connector.key,
        state: CHOICE_STATES.find(({ holds }) => holds(connector))?.state ?? 'untested',
      }));
  }

  constructor(private readonly schedule: ScheduleUtils) {}

  // What the rules read of a change: the connectors it names as found, and the logs the project and
  // the triage the member asking have once it is made (a role or a triage left out stays as it is).
  factsOf({ project, input, connections, connectors }: ProjectChangeInput): ProjectChangeFacts {
    const logs = connections.find((write) => write.role === 'logs');
    const everyHours =
      input.triage === undefined
        ? this.schedule.everyHoursOf(project.triageSchedule)
        : input.triage.everyHours;
    return {
      project,
      enabling: input.enabled === true,
      chosen: connections.flatMap(({ role, connectorId }) =>
        connectorId === null
          ? []
          : [
              {
                role,
                connectorId,
                connector: connectors.find((connector) => connector.id === connectorId) ?? null,
              },
            ],
      ),
      hasLogs: logs === undefined ? project.connectors.logs !== null : logs.connectorId !== null,
      triageOn: everyHours !== null,
    };
  }

  sourceRefusal(source: ProjectsSource, act: SourceAct): DomainError | null {
    return SOURCE_REFUSALS[source][act]();
  }

  changeRefusal(facts: ProjectChangeFacts): DomainError | null {
    return CHANGE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
