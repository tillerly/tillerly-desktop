import { Injectable } from '@nestjs/common';
import type { PermissionKind } from '@tillerly/runner/protocol/policies/policies.types';
import {
  policyCommandSchema,
  policyDestinationSchema,
} from '@tillerly/runner/protocol/policies/policies.validators';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ConnectorNamesUtils } from '../../connectors/utils/connector-names.utils';
import { POLICY_TOOL_NAME } from '../../policies/policies.constants';
import type { AddPolicyRuleBody } from '../../policies/policies.types';
import { DESTINATION_TARGET } from '../permission-requests.constants';
import type {
  AlwaysRuleFacts,
  ConnectorTool,
  PermissionRequestRecord,
} from '../permission-requests.interface';

// The rule of the member's Policy a Permission request answered Always becomes (D154), for its run's
// agent, by the request's kind: a command as a rule writes it (exactly); a destination, host and
// port; a tool, the tool of the member's connector its harness's name is read back to — the longest
// server's name winning, as the refusals of Policies read it (D155). Null when the target names none:
// Always is then not offered.
@Injectable()
export class AlwaysRuleUtils {
  private readonly rules: Readonly<
    Record<PermissionKind, (facts: AlwaysRuleFacts) => AddPolicyRuleBody | null>
  > = {
    command: ({ request }) => this.commandRuleOf(request),
    destination: ({ request }) => this.destinationRuleOf(request),
    tool: (facts) => this.toolRuleOf(facts),
  };

  constructor(
    private readonly names: ConnectorNamesUtils,
    private readonly optional: OptionalUtils,
  ) {}

  ruleOf(facts: AlwaysRuleFacts): AddPolicyRuleBody | null {
    return this.rules[facts.request.kind](facts);
  }

  private commandRuleOf({ target, run }: PermissionRequestRecord): AddPolicyRuleBody | null {
    return (
      this.optional
        .listOf(policyCommandSchema.safeParse(target).data)
        .map((command): AddPolicyRuleBody => ({
          kind: 'command',
          command,
          agents: [run.actorType],
        }))[0] ?? null
    );
  }

  private destinationRuleOf({ target, run }: PermissionRequestRecord): AddPolicyRuleBody | null {
    return (
      this.optional
        .listOf(target.match(DESTINATION_TARGET)?.groups)
        .flatMap((groups) =>
          this.optional.listOf(
            policyDestinationSchema.safeParse({ host: groups.host, port: Number(groups.port) })
              .data,
          ),
        )
        .map((destination): AddPolicyRuleBody => ({
          kind: 'destination',
          host: destination.host,
          port: destination.port,
          agents: [run.actorType],
        }))[0] ?? null
    );
  }

  private toolRuleOf({ request, connectors }: AlwaysRuleFacts): AddPolicyRuleBody | null {
    const matched = this.optional
      .listOf(request.run.harnessKey)
      .flatMap((harnessKey) =>
        connectors.flatMap((connector) =>
          this.optional
            .listOf(this.names.toolOf(harnessKey, connector, request.target))
            .map((tool): ConnectorTool => ({ connectorId: connector.id, tool })),
        ),
      )
      .filter(({ tool }) => POLICY_TOOL_NAME.test(tool))
      .sort((a, b) => a.tool.length - b.tool.length);
    return (
      matched.slice(0, 1).map((match): AddPolicyRuleBody => ({
        kind: 'tool',
        connectorId: match.connectorId,
        tool: match.tool,
        agents: [request.run.actorType],
      }))[0] ?? null
    );
  }
}
