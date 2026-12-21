import type { HealthStatus } from '../../common/common.types';
import type {
  AgentMcpServer,
  ConnectorForUse,
  ConnectorMinimumTools,
} from '../connectors.interface';
import type { ConnectorToolsMiss, ConnectorToolsSource } from './probes.types';

// How the credential of an API connector is checked, by its port's adapter: the call, and the
// statuses of its answers that refuse the credential.
export interface ApiCheck {
  call: () => Promise<string>;
  refusedStatuses: readonly number[];
}

// An adapter's check of the connector of its key: a connector of an account brings several.
export interface KeyedApiCheck {
  key: string;
  check: (connector: ConnectorForUse) => ApiCheck;
}

// What one check said: whether it passed, whether its failure refused the credential, and its message.
export interface ApiCheckResult {
  ok: boolean;
  refused: boolean;
  message: string;
}

// The outcome of an API connector's checks, and what it records on the credential.
export interface ApiVerdict {
  outcome: ProbeOutcome;
  validations: HealthStatus[];
}

// A row of the table of an API connector's outcomes: the first that applies decides.
export interface ApiVerdictRule {
  applies: (results: readonly ApiCheckResult[]) => boolean;
  verdict: (results: readonly ApiCheckResult[]) => ApiVerdict;
}

export interface ProbeOutcome {
  status: HealthStatus;
  message: string;
}

// What a connection test found, and what it says of the credential it read: the outcome recorded on
// the connector, the validations on the credential (none when the test says nothing of it). Found
// first and recorded after, so that a credential can be tried before it is stored.
export interface ProbeVerdict {
  outcome: ProbeOutcome;
  validations: HealthStatus[];
}

export interface McpProbeResult {
  ok: boolean;
  // true when the server refused the credential (401 or 403).
  rejected: boolean;
  toolNames: string[];
  message: string;
  // The HTTP status of its failure, when it answered one (null: none, or it answered).
  status: number | null;
  // What its failure said, the server's words included (null: it answered) — never a header sent.
  cause: string | null;
}

export interface McpProbeInput {
  url: string;
  headers: Record<string, string>;
}

// A row of the table of how the agents' MCP server of an API failed a connection test (D166): the
// first that applies says it, with the connector's name, the status answered and the failure's words.
export interface AgentMcpFailureRule {
  applies: (result: McpProbeResult) => boolean;
  message: (connectorName: string, status: number | null, cause: string) => string;
}

// What decides the outcome of an MCP server's test: what the probe read, and the fewest tools the
// catalogue expects of the server.
export interface McpVerdictFacts {
  result: McpProbeResult;
  minimum: ConnectorMinimumTools;
}

// The outcome of an MCP server's test, and what it records on the credential: nothing when the
// server could not be reached, which says nothing about the credential.
export interface McpVerdict {
  outcome: ProbeOutcome;
  validations: HealthStatus[];
}

// A row of the table of an MCP server's outcomes: the first that applies decides.
export interface McpVerdictRule {
  applies: (facts: McpVerdictFacts) => boolean;
  verdict: (facts: McpVerdictFacts) => McpVerdict;
}

// A connector's tools, read now from its server (D155) — nothing stored, nothing recorded on it
// or its credential —, or else the code's list of the integrations on that server: where they come
// from (null: none), why the server could not be read (null: it was), and its words when it did not
// answer.
export interface ConnectorTools {
  tools: string[];
  source: ConnectorToolsSource | null;
  miss: ConnectorToolsMiss | null;
  message: string | null;
}

// What decides whether a connector's server can be asked for its tools: the connector, the MCP server
// its credential reaches (an MCP connector's own, an API's vendor's — GitHub's —; null: none),
// and what keeps its credential from being used (null: nothing).
export interface ToolListingFacts {
  connector: ConnectorForUse;
  server: AgentMcpServer | null;
  problem: string | null;
}

// A row of the table of why a server is not asked: the first that applies is the miss.
export interface ToolListingMissRule {
  applies: (facts: ToolListingFacts) => boolean;
  miss: ConnectorToolsMiss;
}

// A row of the table of what a probe says of a server: the first that applies is the miss.
export interface ProbeMissRule {
  applies: (result: McpProbeResult) => boolean;
  miss: ConnectorToolsMiss;
}

// What the answer is made of: why the server was not asked or did not answer (null: it answered), what
// it answered (null: not asked), and the integrations' tools on the server.
export interface ToolListingAnswerFacts {
  miss: ConnectorToolsMiss | null;
  probe: McpProbeResult | null;
  integrationTools: readonly string[];
}

// A row of the table of a listing's answer: the first that applies gives the tools and their source.
export interface ToolListingAnswerRule {
  applies: (facts: ToolListingAnswerFacts) => boolean;
  tools: (facts: ToolListingAnswerFacts) => string[];
  source: ConnectorToolsSource | null;
}
