import type { HealthStatus } from '../common/common.types';
import type { McpHttpServer } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { HarnessDescriptorShape } from '../harnesses/harnesses.interface';
import type { HarnessServer } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { ConnectorRole } from './integrations/integrations.types';
import type {
  AgentMcpBase,
  AuthScheme,
  ConnectorAuthMode,
  ConnectorGroup,
  ConnectorKind,
  ConnectorGuidance,
} from './connectors.types';
import type { TrackerKind } from './trackers/trackers.types';
import type { CredentialRecord, StoredCredential } from '../credentials/credentials.interface';
import type { CredentialSecret, CredentialSummary } from '../credentials/credentials.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { ProbeVerdict } from './probes/probes.interface';

// A connector of the catalogue, as a plug-in brings it: the row ensured for every member at
// bootstrap (D30), what the dashboard says of it, and, for an API the agents reach through its
// vendor's MCP server with the same credential (GitHub's), that server — null for none.
export interface CatalogueConnector {
  defaults: ConnectorDefaults;
  guidance: ConnectorGuidance;
  // Where the dashboard lists it.
  group: ConnectorGroup;
  agentMcp: CatalogueAgentMcp | null;
}

// The MCP server the agents reach an API through with its credential, as the catalogue states it
// (D166): its URL — whole, or joined after the connector's URL (`base`) —,
// and the headers it is sent beside the credential's.
export interface CatalogueAgentMcp {
  base: AgentMcpBase;
  url: string;
  headers: Record<string, string>;
}

// An MCP server a session reaches with a connector's credential: its URL, and the headers it is sent
// beside the credential's (the toolsets GitHub's server opens).
export interface AgentMcpServer {
  url: string;
  headers: Record<string, string>;
}

// A connector named by a project, with the roles it fills.
export interface IntegratedConnector {
  id: string;
  name: string;
  roles: ConnectorRole[];
  // The tracker of a site of one: what a project's Tickets on it are read in is its to say.
  tracker: TrackerKind | null;
}

// A connector as stored, its credential without the secret.
export interface ConnectorRecord extends OwnerRef {
  id: string;
  key: string;
  name: string;
  description: string;
  kind: ConnectorKind;
  authMode: ConnectorAuthMode;
  authScheme: AuthScheme;
  url: string | null;
  harnessServerName: string | null;
  tracker: TrackerKind | null;
  builtIn: boolean;
  status: HealthStatus;
  statusMessage: string | null;
  checkedAt: Date | null;
  credential: CredentialRecord | null;
  // The projects that use it, by name.
  usedBy: string[];
}

// A connector as the code that calls it reads it: its credential with the secret, encrypted.
export interface ConnectorForUse extends OwnerRef {
  id: string;
  key: string;
  name: string;
  kind: ConnectorKind;
  authMode: ConnectorAuthMode;
  authScheme: AuthScheme;
  url: string | null;
  harnessServerName: string | null;
  tracker: TrackerKind | null;
  builtIn: boolean;
  credential: StoredCredential | null;
}

export interface ConnectorDefaults {
  key: string;
  name: string;
  description: string;
  kind: ConnectorKind;
  authMode: ConnectorAuthMode;
  authScheme: AuthScheme;
  url: string | null;
  harnessServerName: string | null;
  tracker: TrackerKind | null;
  // The fewest tools its MCP server answers with when the credential has every scope it needs; a
  // test with fewer refuses the credential. Code only: never stored.
  minimumTools: ConnectorMinimumTools | null;
}

export interface ConnectorMinimumTools {
  count: number;
  // What a server with fewer tools is missing, in the words of the test's message.
  missing: string;
}

export interface NewConnector {
  key: string;
  name: string;
  description: string;
  url: string;
  authScheme: AuthScheme;
  tracker?: TrackerKind;
}

export interface ConnectorChange {
  name?: string;
  description?: string;
  url?: string | null;
  authMode?: ConnectorAuthMode;
  authScheme?: AuthScheme;
  harnessServerName?: string | null;
}

export interface RunConnectors {
  mcpServers: Record<string, McpHttpServer>;
  // The MCP servers a session reaches, by connector key: the name the harness knows the server by when
  // it authorizes it, or null for a server of the session's MCP configuration (under its key). Each
  // harness adapter writes from it the names its tools have.
  harnessNames: Record<string, string | null>;
  blockers: string[];
}

export interface RunConnectorsInput {
  // The run's owner: their connectors, with their credentials (D30, D32).
  owner: OwnerRef;
  keys: string[];
  // The keys whose MCP server the session's agent is given tools on: an API whose vendor's MCP server
  // the agents reach with the same credential (CatalogueConnector.agentMcpUrl) joins only for them.
  agentKeys: readonly string[];
  // The run owner's harness, with the servers their Runner reported and where it found the CLI.
  descriptor: HarnessDescriptorShape;
  servers: readonly HarnessServer[];
  binaryPath: string | null;
}

export interface HarnessServerReport {
  name: string;
  status: string;
}

export interface AuthHeadersInput {
  scheme: AuthScheme;
  username: string | null;
  secret: CredentialSecret;
}

// What a check of a connector records on it.
export interface ConnectorStatus {
  status: HealthStatus;
  message: string | null;
}

export interface ConnectorViewFacts {
  siteUrl: string | null;
  credential: CredentialSummary | null;
  // The harness the member's agents run on: its rule names the connector's tools.
  harnessKey: string;
  guidance: ConnectorGuidance;
  group: ConnectorGroup;
}

// What one connector brings to a run: the name the harness knows its server by (null: under its key),
// its MCP server, or what blocks it.
export interface RunConnectorPart {
  harnessName?: string | null;
  mcpServer?: McpHttpServer;
  blocker?: string;
}

export interface RunConnectorContext {
  agentKeys: readonly string[];
  descriptor: HarnessDescriptorShape;
  servers: readonly HarnessServer[];
  binaryPath: string | null;
  now: Date;
}

// What decides what a connector stored with a credential brings to a run: the connector, what keeps
// its credential from being used (null: nothing), and its headers, built from the decrypted secret only
// when its server joins the run.
export interface CredentialPartFacts {
  connector: ConnectorForUse;
  // The MCP server its credential reaches in the session: an MCP connector's, an API's vendor's for
  // the agent given its tools; null for none.
  server: AgentMcpServer | null;
  problem: string | null;
  headers: () => Record<string, string>;
}

// A row of the table of what a stored credential brings to a run: the first that applies decides.
export interface CredentialPartRule {
  applies: (facts: CredentialPartFacts) => boolean;
  part: (facts: CredentialPartFacts) => RunConnectorPart;
}

// A credential tried before it is stored, for the connector it is tried on (TriedCredentials, D223).
export interface TriedCredential {
  connectorId: string;
  credential: StoredCredential | null;
}

// What decides whether a credential tried before it is stored may be stored (D223): the connector, and
// what its test said with the credential.
export interface CandidateFacts {
  connector: ConnectorForUse;
  verdict: ProbeVerdict;
}

// A case of a connector's address moving (ORIGIN_MOVES): the address it moves to, none for none, and
// whether that is another origin.
export interface OriginMove {
  to: string | null;
  moves: boolean;
}

// The connector a credential was tested with, and the same connector read again before the credential
// is stored (D222, D223).
export interface TestedConnectorFacts {
  tested: ConnectorForUse;
  now: ConnectorForUse;
}

// What the update rules read: the connector as it is, and the change asked.
export interface ConnectorUpdateFacts {
  connector: ConnectorRecord;
  change: ConnectorChange;
}

// What decides whether a connector can be deleted: the projects that use it keep it.
export interface ConnectorDeleteFacts {
  connector: ConnectorRecord;
}

// One item's share of a loop's tick that reads a vendor, and what to do when it fails alone
// (VendorFailureUtils.isolate).
export interface IsolatedWork {
  work: () => Promise<void>;
  skipped: (cause: string) => void;
}
