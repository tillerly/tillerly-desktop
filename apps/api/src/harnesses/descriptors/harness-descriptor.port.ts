import type {
  HarnessCheckResult,
  HarnessGuarantees,
} from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { HarnessDescriptorShape, ServerStatusQuery } from '../harnesses.interface';

// What the API knows of an agent CLI without running it: its key, what of a policy it guarantees,
// whether it tells the usage of its plan, and what a Runner's report of its servers means. The Runner
// runs the CLI through a HarnessAdapter of the same key (apps/runner): what the two must agree on is the
// Runner's protocol (D96). A new harness is one descriptor here, under HARNESS_DESCRIPTORS, and one
// adapter there.
export abstract class HarnessDescriptor implements HarnessDescriptorShape {
  abstract readonly key: string;
  // What of an agent's policy it can guarantee: a session asking for more does not start on it.
  abstract readonly guarantees: HarnessGuarantees;
  // Whether its adapter reads the usage of the plan of the account logged in.
  abstract readonly readsUsage: boolean;
  // The files of a repository its agents read as the repository's rules, as a prompt says them
  // ({{harnessRulesFiles}}, markdown): the resolver and the planner follow them.
  abstract readonly rulesFiles: string;
  // The prefixes of the variables the harness reads its own settings from, which a command secret
  // never sets (D225): the protocol's, the Runner refusing a job that carries one.
  abstract readonly reservedEnvPrefixes: readonly string[];

  // Whether its vendor accepts an API key, asked of the vendor's API with no model run — at `apiUrl` in
  // place of the vendor's own when the configuration names one (the end-to-end tests' fake); null:
  // the harness knows no such check, and its key stays not checked.
  checkApiKey(_apiKey: string, _apiUrl: string | null): Promise<HarnessCheckResult | null> {
    return Promise.resolve(null);
  }

  // Whether one of the servers the harness authorizes itself is connected, read from what the member's
  // Runner reported: the API runs no CLI.
  abstract serverStatusOf(query: ServerStatusQuery): HarnessCheckResult;

  // The name the harness gives a server's tools, as its permissions name them.
  abstract toolPrefixOf(serverName: string): string;

  // A tool of the server, read back from the name the harness gives it in its permissions and its
  // denials (D155): null when the name is no tool of that server.
  abstract toolOf(serverName: string, harnessTool: string): string | null;
}
