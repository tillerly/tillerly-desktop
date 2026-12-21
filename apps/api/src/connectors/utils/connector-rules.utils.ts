import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import {
  ApiConnectorNeedsCredential,
  BuiltInAuthenticationFixed,
  BuiltInNotDeletable,
  ConnectorInUse,
  ConnectorMovedWhileTested,
  CredentialRefusedNotSaved,
} from '../connectors.errors';
import type {
  CandidateFacts,
  ConnectorDeleteFacts,
  ConnectorUpdateFacts,
  TestedConnectorFacts,
} from '../connectors.interface';
import type { UpdateConnectorBody } from '../connectors.types';
import type { CredentialUpdateBody } from '../../credentials/credentials.types';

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
// uses), each the first rule of its table that does not hold; whether a change is tested again;
// whether it takes the connector's credential away; and whether a credential tried may be stored.
@Injectable()
export class ConnectorRulesUtils {
  // Whether a change of the connector is tested again at once: a new address, a new way to send its
  // credential or a new mode is a connection never tried, whose last test says nothing of it.
  retestsUpdate(change: UpdateConnectorBody): boolean {
    return [change.url, change.authScheme, change.authMode, change.harnessServerName].some(
      (field) => field !== undefined,
    );
  }

  // Whether a change of the credential is tested again at once: a new username, or a new expiry —
  // whose verdict the last test may have stopped at, the secret itself never sent. A label alone
  // keeps the last test.
  retestsCredentialChange(change: CredentialUpdateBody): boolean {
    return change.username !== undefined || change.expiresAt !== undefined;
  }

  // Whether a change sends the connector to another origin — scheme, host or port —: the credential was
  // given for the address before, and is never sent to the new one (D222). A path changed alone keeps
  // it, the same server answering; an address given or taken away is another origin.
  dropsCredential({ connector, change }: ConnectorUpdateFacts): boolean {
    return change.url !== undefined && this.originOf(change.url) !== this.originOf(connector.url);
  }

  // The refusal of a credential tried before it is stored (D223): one its test says the vendor refused
  // — a 401 or a 403 of its port, an MCP server's, too few tools. A test that failed otherwise — not
  // reachable, a 5xx — says nothing of the credential, which is stored.
  candidateRefusal({ connector, verdict }: CandidateFacts): DomainError | null {
    return verdict.validation === 'error'
      ? new CredentialRefusedNotSaved(connector.name, verdict.outcome.message)
      : null;
  }

  // The refusal of a credential tested on one address while its connector moved to another origin
  // (D222): the token is never stored for an address it was not tested on.
  movedRefusal({ tested, now }: TestedConnectorFacts): DomainError | null {
    return this.originOf(tested.url) === this.originOf(now.url)
      ? null
      : new ConnectorMovedWhileTested(tested.name);
  }

  updateRefusal(facts: ConnectorUpdateFacts): DomainError | null {
    return UPDATE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  deleteRefusal(facts: ConnectorDeleteFacts): DomainError | null {
    return DELETE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // An address's origin, as `URL` writes it (a default port dropped); none for no address, or one that
  // does not parse — stored before its rule —, which names no server a credential could be sent to.
  private originOf(url: string | null): string | null {
    return url === null ? null : (URL.parse(url)?.origin ?? null);
  }
}
