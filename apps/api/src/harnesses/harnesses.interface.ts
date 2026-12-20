import type { HealthStatus } from '../common/common.types';
import type { CredentialRecord } from '../credentials/credentials.interface';
import type {
  HarnessAuthMode,
  HarnessReport,
  HarnessServer,
  HarnessUsageWindow,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { HarnessUsageSource, ModelView, HarnessGuidance } from './harnesses.types';
import type { RunnerAnswer } from '../runners/runners.types';
import type {
  HarnessCheckResult,
  HarnessGuarantees,
} from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { CredentialSummary } from '../credentials/credentials.types';

// Whether runs can start on a harness, and with what.
export interface HarnessReadiness {
  ok: boolean;
  // ok, error, or unknown while the member's machine has not checked it yet: never an error.
  status: HealthStatus;
  message: string;
  harnessId: string;
  harnessKey: string;
  descriptor: HarnessDescriptorShape;
  // Where the member's Runner found the CLI, as it reported it.
  binaryPath: string | null;
  // The servers the harness authorizes itself, as the member's Runner reported them.
  servers: HarnessServer[];
  apiKey: string | null;
  defaultModelKey: string | null;
  // The version of its CLI the member's Runner last reported: what a run records it ran on (D133).
  version: string | null;
}

// A reading of the usage a member's Runner answered, kept in memory: the limits read (ok), or why
// they could not be over the ones read before (error), or none answered yet (unread); when it arrived
// and which ask it answered, by the API's clock.
export interface HarnessUsageAnswer {
  state: 'ok' | 'error' | 'unread';
  windows: HarnessUsageWindow[];
  details: string | null;
  message: string | null;
  readAt: string | null;
  answeredAt: Date | null;
  answeredAskAt: Date | null;
}

// What decides where a harness's usage view comes from: the member's login of it, and whether the
// harness can tell its usage at all.
export interface HarnessUsageFacts {
  authMode: HarnessAuthMode;
  readable: boolean;
}

export interface HarnessUsageSourceRule {
  holds: (facts: HarnessUsageFacts) => boolean;
  source: HarnessUsageSource;
}

export interface HarnessConfigurationRecord {
  binaryPath: string | null;
  resolvedBinaryPath: string | null;
  authMode: HarnessAuthMode;
  defaultModelId: string | null;
  defaultModelKey: string | null;
  status: HealthStatus;
  statusMessage: string | null;
  version: string | null;
  checkedAt: Date | null;
  checkedOn: string | null;
  servers: HarnessServer[];
  askedAt: Date | null;
  answeredAskAt: Date | null;
  reportedAt: Date | null;
}

// A harness of the catalogue with one member's configuration and models (D44), without their key:
// what reads the CLI. `selected` is what they stored; the default harness of a member who selected
// none is HarnessSelectionUtils'.
export interface HarnessMachineRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  available: boolean;
  selected: boolean;
  configuration: HarnessConfigurationRecord;
  models: ModelView[];
}

// A harness as a member reads it: with their own API key of it (D30).
export interface HarnessRecord extends HarnessMachineRecord {
  credential: CredentialRecord | null;
}

export interface ModelRecord {
  id: string;
  harnessId: string;
}

// What a Runner reported of the harnesses on its machine, and the ask it answers (null: none): its
// hello, a report it sent.
export interface HarnessReportsInput {
  reports: readonly HarnessReport[];
  askedAt: Date | null;
  machine: string;
}

// A Runner's report of a harness, to record on the member's configuration of it: what it found,
// the ask it answers (the API's time of it, null: none), on which machine, and when it arrived.
export interface HarnessReportInput {
  report: HarnessReport;
  askedAt: Date | null;
  machine: string;
  reportedAt: Date;
}

// Whether a member's sessions can start on their harness, as the page shows it: not checked yet
// (unknown), what must be fixed (error), or ready (ok).
export interface HarnessHealth {
  status: HealthStatus;
  message: string | null;
}

export interface HarnessConfigurationChange {
  binaryPath?: string | null;
  authMode?: HarnessAuthMode;
  defaultModelId?: string | null;
}

// What a change writes of the member's choices in their tenant (D179): undefined leaves it.
export interface MemberHarnessChange {
  authMode?: HarnessAuthMode;
  defaultModelId?: string | null;
}

// What a change writes of the person's machine part (D179): the CLI's path; undefined leaves it.
export interface MachineHarnessChange {
  binaryPath?: string | null;
}

// A harness of the catalogue, by its id and its key: what a Runner's report is recorded against.
export interface HarnessRef {
  id: string;
  key: string;
}

// The logins the members of a person set of a harness, and how many members they have: one who set
// nothing logs in by the account.
export interface HarnessLoginFacts {
  logins: readonly HarnessAuthMode[];
  members: number;
}

export interface HarnessDefaults {
  key: string;
  name: string;
  description: string;
  available: boolean;
}

export interface ModelDefaults {
  key: string;
  name: string;
}

// What decides whether runs can start: the member's harness with the last report of their Runner,
// and their API key of it.
export interface ReadinessFacts {
  harness: HarnessRecord;
  now: Date;
}

export interface HarnessViewFacts {
  available: boolean;
  guidance: HarnessGuidance;
  credential: CredentialSummary | null;
  health: HarnessHealth;
  answer: RunnerAnswer;
}

// A member's choice of a model.
export interface ModelChange {
  enabled: boolean;
}

// The path of a harness's CLI a member set on the Harness page, and its login, as the Runner reads
// them: it checks with them.
export interface ConfiguredBinary {
  key: string;
  binaryPath: string | null;
  authMode: HarnessAuthMode;
}

// Whether a server the harness authorizes itself is connected, read from what the member's Runner
// reported: the servers, the name the connector is known by, and where the CLI is, for the
// message that says how to log in.
export interface ServerStatusQuery {
  servers: readonly HarnessServer[];
  name: string;
  binaryPath: string | null;
}

// What the API knows of an agent CLI: the shape HarnessDescriptor (descriptors/), the DI token, implements. The
// contract names this interface, never the class, so that what imports the contract (the dashboard
// included) never reaches a class file.
export interface HarnessDescriptorShape {
  readonly key: string;
  readonly guarantees: HarnessGuarantees;
  readonly readsUsage: boolean;
  readonly rulesFiles: string;
  serverStatusOf(query: ServerStatusQuery): HarnessCheckResult;
  toolPrefixOf(serverName: string): string;
  toolOf(serverName: string, harnessTool: string): string | null;
  checkApiKey(apiKey: string, apiUrl: string | null): Promise<HarnessCheckResult | null>;
}
