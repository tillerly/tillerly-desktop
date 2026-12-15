import { Injectable } from '@nestjs/common';
import { policyDestinationSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import { DAY_MS } from '../../common/common.constants';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ConnectorNamesUtils } from '../../connectors/utils/connector-names.utils';
import type { DeniedToolFact, RefusedHostFact } from '../../runs/refusals/refusals.interface';
import { POLICY_REFUSALS_WINDOW_DAYS, POLICY_TOOL_NAME } from '../policies.constants';
import type {
  HostRefusalFacts,
  MatchedToolRefusal,
  PolicyToolGrant,
  ToolRefusalFacts,
} from '../policies.interface';
import type { ConnectorView } from '../../connectors/connectors.types';

// What an agent's sessions were refused that a rule of the member's can allow (D155): a tool the
// harness denied, on the server of one of their connectors — named as the harness names it, the longest
// server's name winning —, and a host their Runner's proxy refused on the loopback or by the network's
// closure (D202). What no rule could
// name, or a rule already allows, is left out.
@Injectable()
export class PolicyRefusalsUtils {
  constructor(
    private readonly names: ConnectorNamesUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // The first instant of the window the page reads.
  sinceOf(now: Date): Date {
    return new Date(now.getTime() - POLICY_REFUSALS_WINDOW_DAYS * DAY_MS);
  }

  // Each tool denied on a connector of the member's, its denials under several harnesses joined: a
  // name no connector's server gives, that is no tool's name, or that their Policy allows is dropped.
  toolsOf({ denied, connectors, policy }: ToolRefusalFacts): MatchedToolRefusal[] {
    const matched = denied
      .flatMap((fact) => this.matchOf(fact, connectors))
      .filter((refusal) => POLICY_TOOL_NAME.test(refusal.tool))
      .filter((refusal) => !this.allowed(refusal, policy.tools));
    return Array.from(new Set(matched.map((refusal) => this.keyOf(refusal))), (key) =>
      this.joined(matched.filter((refusal) => this.keyOf(refusal) === key)),
    );
  }

  // Each host a destination's rule could name and their Policy does not allow already.
  hostsOf({ refused, policy }: HostRefusalFacts): RefusedHostFact[] {
    return refused
      .filter(
        (fact) => policyDestinationSchema.safeParse({ host: fact.host, port: fact.port }).success,
      )
      .filter(
        (fact) =>
          !policy.grants.destinations.some(
            (destination) => destination.host === fact.host && destination.port === fact.port,
          ),
      );
  }

  // The tool on the connector whose server's name is the longest the harness's name starts with: the
  // fewest characters left for the tool.
  private matchOf(
    fact: DeniedToolFact,
    connectors: readonly ConnectorView[],
  ): MatchedToolRefusal[] {
    return connectors
      .flatMap((connector) =>
        this.optional
          .listOf(this.names.toolOf(fact.harnessKey, connector, fact.tool))
          .map((tool) => ({
            connector,
            tool,
            runs: fact.runs,
            lastAt: fact.lastAt,
            lastRunId: fact.lastRunId,
          })),
      )
      .sort((a, b) => a.tool.length - b.tool.length)
      .slice(0, 1);
  }

  // A rule of the member's gives the tool already: every tool of its server, or the tool by its name.
  private allowed(refusal: MatchedToolRefusal, grants: readonly PolicyToolGrant[]): boolean {
    return grants.some(
      (grant) =>
        grant.server === refusal.connector.key &&
        (grant.tools === null || grant.tools.includes(refusal.tool)),
    );
  }

  private keyOf(refusal: MatchedToolRefusal): string {
    return `${refusal.connector.id}\u0000${refusal.tool}`;
  }

  // One tool's denials under several harnesses, as one: the sessions added — a session runs on one
  // harness —, the newest time and session. `refusals` holds one at least.
  private joined(refusals: readonly MatchedToolRefusal[]): MatchedToolRefusal {
    const newest = Array.from(refusals).sort((a, b) => b.lastAt.localeCompare(a.lastAt))[0];
    return {
      connector: newest.connector,
      tool: newest.tool,
      runs: refusals.reduce((total, refusal) => total + refusal.runs, 0),
      lastAt: newest.lastAt,
      lastRunId: newest.lastRunId,
    };
  }
}
