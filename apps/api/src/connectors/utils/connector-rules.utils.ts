import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import {
  ApiConnectorNeedsCredential,
  BuiltInAuthenticationFixed,
  BuiltInNotDeletable,
  ConnectorInUse,
} from '../connectors.errors';
import type { ConnectorDeleteFacts, ConnectorUpdateFacts } from '../connectors.interface';

const UPDATE_RULES: readonly Rule<ConnectorUpdateFacts, DomainError>[] = [
  // An API connector is called by this service: the harness cannot authorize it.
  {
    holds: ({ connector, change }) => connector.kind !== 'api' || change.authMode !== 'harness',
    refusal: ({ connector }) => new ApiConnectorNeedsCredential(connector.name),
  },
  {
    holds: ({ connector, change }) =>
      !connector.builtIn || !change.authScheme || change.authScheme === connector.authScheme,
    refusal: ({ connector }) => new BuiltInAuthenticationFixed(connector.name),
  },
];

const DELETE_RULES: readonly Rule<ConnectorDeleteFacts, DomainError>[] = [
  {
    holds: ({ connector }) => !connector.builtIn,
    refusal: ({ connector }) => new BuiltInNotDeletable(connector.name),
  },
  // A project that uses it would lose its role: PostgreSQL refuses it too (project_connectors).
  {
    holds: ({ connector }) => connector.usedBy.length === 0,
    refusal: ({ connector }) => new ConnectorInUse(connector.name, connector.usedBy),
  },
];

// `ConnectorRulesUtils`: the refusals of a connector's update (an API connector the harness
// cannot authorize, a built-in's scheme fixed) and of its delete (a built-in one, one a project
// uses), each the first rule of its table that does not hold.
@Injectable()
export class ConnectorRulesUtils {
  updateRefusal(facts: ConnectorUpdateFacts): DomainError | null {
    return UPDATE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  deleteRefusal(facts: ConnectorDeleteFacts): DomainError | null {
    return DELETE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}
