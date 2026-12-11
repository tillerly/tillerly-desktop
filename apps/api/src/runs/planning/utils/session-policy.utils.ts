import { Injectable } from '@nestjs/common';
import type { AgentPolicy, McpGrant } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { POLICY_WORDS } from '../planning.constants';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { PolicySupportInput, ServerGrant, SessionPolicyInput } from '../planning.interface';

// The policy of a session, in no harness's words (the harness adapter writes it in its own), and
// whether its harness can guarantee it: a session asking for more than its harness guarantees does
// not start, rather than run on a promise of its prompt.
@Injectable()
export class SessionPolicyUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // Its actor's policy and the servers it is granted, each once (all its tools when any grant says
  // all), but for the servers it does not reach: a connector with no MCP server here grants nothing.
  of({ actor, grants, harnessNames }: SessionPolicyInput): AgentPolicy {
    const servers = [...new Set(grants.map((grant) => grant.server))].filter(
      (server) => server in harnessNames,
    );
    return {
      ...actor,
      mcp: servers.map((server) => this.grantOf(server, grants, harnessNames[server] ?? null)),
    };
  }

  // What the harness cannot guarantee of the policy, as the human reads it; null: nothing.
  refusalOf({ policy, guarantees, harnessKey, actorName }: PolicySupportInput): string | null {
    const missing = [
      ...this.unguaranteed(guarantees.files, policy.files, POLICY_WORDS.files),
      ...this.unguaranteed(guarantees.shell, policy.shell, POLICY_WORDS.shell),
      ...this.unguaranteed(guarantees.git, policy.git.access, POLICY_WORDS.git),
    ];
    return missing.length === 0
      ? null
      : `The harness ${harnessKey} cannot guarantee that the ${actorName} ${missing.join(', ')}: choose another harness on Settings › Harness`;
  }

  // What the policy asks of one of its parts, as the human reads it, when the harness cannot guarantee
  // it; nothing when it can.
  private unguaranteed<T extends string>(
    guaranteed: readonly T[],
    asked: T,
    words: Record<T, string>,
  ): string[] {
    return this.optional.itemsWhen(!guaranteed.includes(asked), [words[asked]]);
  }

  // A server's tools, the union of its grants' lists; every tool when a grant gives every one (a custom
  // server's, D153).
  private toolsOf(lists: readonly (readonly string[] | null)[]): string[] | null {
    return lists.some((list) => list === null)
      ? null
      : Array.from(new Set(lists.flatMap((list) => list ?? [])));
  }

  private grantOf(
    server: string,
    grants: readonly ServerGrant[],
    harnessName: string | null,
  ): McpGrant {
    const tools = grants.filter((grant) => grant.server === server).map((grant) => grant.tools);
    return { server, harnessName, tools: this.toolsOf(tools) };
  }
}
