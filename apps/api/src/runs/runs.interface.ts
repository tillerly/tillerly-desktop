import type { RefusedFolder, SandboxReport } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { ActorType } from '../actors/actors.types';
import type { PlanMessageRole, PlanTicketType } from '../plans/plans.types';
import type { ProjectRecord } from '../projects/projects.interface';
import type { FoldedBuildState } from '../work/builds/builds.types';
import type { TicketStatus } from '../work/work.types';
import type { LogKind, RunFailureKind, RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { RunBlockedCode, RunTrigger, PlanActiveRun } from './runs.types';
import type { PlanConversationTurn } from './planning/planning.interface';
import type { OwnerChange, OwnerRef } from '../tenancy/tenancy.interface';
import type {
  ReportedRun,
  RunLogLine,
  RunReporter,
} from '@tillerly/runner/protocol/runs/runs.interface';

// What the runs module answers as a whole: the run its families pass along (PlannableRun), its
// lifecycle's statements, and what other modules read of the runs. The families' own contracts are
// in their folders: planning/, queue/, dispatch/, views/. What the dashboard reads of them is a schema
// of runs.validators.ts (D177).

// Who is calling the workflow MCP server: resolved from the token of the run.
export interface RunContext {
  runId: string;
  // The run's owner: what its agent writes is theirs (D19).
  owner: OwnerRef;
  // The project of a triage or resolver run; null for the runs of a plan.
  projectId: string | null;
  planId: string | null;
  actorType: ActorType;
  slot: number;
  resolverCount: number;
}

// A run's token, given once to its Runner in the job, and the hash its row keeps of it (D94).
export interface IssuedRunToken {
  token: string;
  hash: string;
}

// A run a Runner's hello reports it holds, by the hash of the token it reports with it: one whose
// hash is not its row's is not followed again.
export interface ReportedRunHash {
  runId: string;
  runTokenHash: string;
}

// The planned ticket a resolver session was started for, read when it claims or tracks a ticket —
// not when it starts: a planned ticket started again enters the Builder on its session's RunQueued,
// which the dispatch does not wait for (D80). Its key on the tracker (none while the planned ticket is
// unpublished) and its title, which a claim of that key records as its summary.
export interface StartedForTicket {
  key: string | null;
  summary: string;
  // Its type, which names a new branch's prefix, and the existing branch chosen for it at Start
  // (D136), null for a new branch.
  type: PlanTicketType;
  branch: string | null;
  // When its Builder ticket was created — its own, a planned one entered at Start again (D80), or its
  // plan's: a new start from the Builder, which alone takes a ticket cancelled before it again. Null
  // when there is none.
  builderStartedAt: Date | null;
}

// How a write ends runs that have not finished: cancelled or failed, when and why.
export interface RunEnd {
  status: 'cancelled' | 'failed';
  finishedAt: Date;
  error: string;
}

// A run that started, as the dispatch tells its listeners once its start is written, before its job
// reaches the Runner (Planning records what a planner's conversation started with): not in the
// outbox, whose RunStarted carries none of it.
export interface RunStartedEvent {
  runId: string;
  // The prompt it runs (RunPlan.prompt).
  prompt: RunPrompt;
  // The planner's conversation it starts or resumes; null for every other actor.
  planConversation: PlanConversationTurn | null;
}

export interface RunFinishedEvent {
  runId: string;
  // Whose run it was: what its listeners read and write is of this organization.
  owner: OwnerRef;
  actorType: ActorType;
  slot: number;
  projectId: string | null;
  planId: string | null;
  planTicketId: string | null;
  status: RunStatus;
  summary: string | null;
  error: string | null;
  // Why it failed, as a kind (D159): what its listeners read to ask its member, never its words.
  failureKind: RunFailureKind | null;
  sessionId: string | null;
}

// An actor and its organization's configuration, as a run reads them.
export interface RunActor {
  id: string;
  type: ActorType;
  name: string;
  configuration: RunConfiguration;
}

// How many of an actor run for the run's owner: their own resolvers (D58), at most the organization's
// number (D72), as many as it allows when they set none; one for the other actors. The rest is the
// code's (ACTOR_PROFILES).
export interface RunConfiguration {
  instances: number;
}

// A queued run with everything its preparation reads.
export interface PlannableRun {
  id: string;
  // The member whose Runner runs it (D39), and their name, which a waiting reason says.
  owner: OwnerRef;
  ownerName: string;
  actorId: string;
  slot: number;
  projectId: string | null;
  planId: string | null;
  planTicketId: string | null;
  blockedReason: string | null;
  // The code of its reason: null while it waits for nothing, or for a reason stored with no code.
  blockedCode: RunBlockedCode | null;
  // The owner of the plan it works for — its own (a turn, a publish) or its ticket's (an
  // implementation) — or null for a session of no plan.
  planOwnerId: string | null;
  actor: RunActor;
  project: ProjectRecord | null;
  plan: PlannablePlan | null;
  planTicket: PlannablePlanTicket | null;
  followUpTicket: PlannableFollowUpTicket | null;
}

// The plan of a planner or publisher run, with its repositories.
export interface PlannablePlan {
  id: string;
  title: string;
  // The repository the plan publishes on, as Publish stored it: one of its repositories, or none.
  documentationProjectId: string | null;
  repositories: ProjectRecord[];
}

// The planned ticket a resolver session implements.
export interface PlannablePlanTicket {
  planId: string;
  ticketKey: string | null;
  position: number;
  type: PlanTicketType;
  // The existing branch chosen for it at Start (D136), null for a new branch.
  branch: string | null;
  title: string;
  planTitle: string;
}

// The ticket a follow-up session goes back to.
export interface PlannableFollowUpTicket {
  id: string;
  key: string;
  projectId: string;
  status: TicketStatus;
  branch: string | null;
  pullRequestId: number | null;
  // The builds of its head commit, folded, and the ones that failed.
  headBuild: FoldedBuildState;
  failedBuilds: FailedBuild[];
  // Since when the comments on its tracker are new to the session (D82): since the session that ended
  // last on it started. Null when none ended.
  trackerSince: Date | null;
}

// A red build of a head commit, as a session to fix it is told.
export interface FailedBuild {
  // The connector of the CI provider that ran it: a Fix the build session reads it through that
  // provider's MCP server.
  provider: string;
  pipeline: string;
  webUrl: string;
}

// Where the dispatch hears of a run it follows on a Runner process: what the harness prints, and
// whether that process is connected to the API.
// Where a Runner's reports of a run go, in the API: its log by batches, each stored before the Runner
// is answered (D122), and its start.
export interface RunFollowing extends Pick<RunReporter, 'init'> {
  logs(lines: readonly RunLogLine[]): Promise<void>;
  // The Runner's stream closed: why the run is unattended, as the human must fix it; null once the
  // Runner is back and holds the run.
  unattended(reason: string | null): void;
}

export interface RunOutcome {
  status: RunStatus;
  finishedAt: Date;
  durationMs: number;
  numTurns: number | null;
  costUsd: number | null;
  summary: string | null;
  error: string | null;
  // Why it failed, as a kind (D159): null when it succeeded.
  failureKind: RunFailureKind | null;
  permissionDenials: string[] | null;
  // Its sandbox and the destinations of its commands, as its Runner reported them (D133); null when
  // it reported none.
  sandbox: SandboxReport | null;
  // The folders it was refused that its person may allow (D206).
  refusedFolders: readonly RefusedFolder[];
}

// The prompt a run ran, as it records it: its owner's Custom prompt version, null for the Default
// instructions, and the revisions (prompt_revisions.hash) of the parts of the code it ran. A resumed
// planner turn records what its conversation started with: all three null for a conversation that
// recorded nothing (plan_conversation_prompts).
export interface RunPrompt {
  versionId: string | null;
  coreRevision: string | null;
  // Null when a version ran.
  defaultInstructionsRevision: string | null;
}

export interface RunStart {
  // The member it was prepared for: their Runner is handed its job.
  owner: OwnerRef;
  startedAt: Date;
  harnessKey: string;
  // The version of its harness the member's Runner last reported (D133).
  harnessVersion: string | null;
  // The prompt it runs, which it records.
  prompt: RunPrompt;
  model: string;
  // The hash of its run token, which a restart checks the token a hello reports against (D94).
  runTokenHash: string;
}

export interface NewRun {
  // The member whose Runner runs it (D39).
  owner: OwnerRef;
  actorId: string;
  slot: number;
  trigger: RunTrigger;
  projectId?: string;
  planId?: string;
  planTicketId?: string;
  followUpTicketId?: string;
}

// A session that goes back to a ticket: one queued per ticket (D60, runs_one_queued_follow_up_per_ticket).
export interface NewFollowUp extends NewRun {
  followUpTicketId: string;
}

// A plan's work, as its sessions are found: the plan's turns, its tickets' implementations, and the
// sessions on its resolvers' tickets, by their keys.
export interface PlanWork {
  planId: string;
  ticketKeys: readonly string[];
}

// An active session on a plan's work, with what decides its resolver once it moves (Reassign).
export interface PlanWorkRun {
  id: string;
  status: RunStatus;
  actorType: ActorType;
  slot: number;
  projectId: string | null;
  // The resolvers' ticket it is on: the one it follows up, implements or was linked to; none for a
  // plan's turn, or a planned ticket not published.
  ticketKey: string | null;
}

// A plan's queued sessions moving with it (Reassign, D59): each to the new owner, its project and
// the resolver given to it, by the run's id.
export interface RunReassignment extends OwnerChange {
  slots: ReadonlyMap<string, number>;
}

// The planning conversation of a planner turn: the plan, its repositories and its messages.
export interface PlannerTurn {
  id: string;
  title: string;
  epicKey: string | null;
  createEpic: boolean;
  harnessSessionId: string | null;
  // The prompt the conversation the turn resumes started with (plan_conversation_prompts); all null
  // when none was recorded — a conversation started before prompts were recorded.
  conversationPrompt: RunPrompt;
  repositories: ProjectRecord[];
  messages: PlannerTurnMessage[];
}

// A message of a plan's conversation, as a planner turn reads it: unanswered while its runId is null.
export interface PlannerTurnMessage {
  id: string;
  role: PlanMessageRole;
  content: string;
  runId: string | null;
}

// A plan and its tickets: what the facts of its sessions are read for, with every other plan of a list
// at once (planRunFactsOf, D122).
export interface PlanTicketsRef {
  planId: string;
  planTicketIds: readonly string[];
}

export interface PlanRunFacts {
  activeRun: PlanActiveRun | null;
  planningCostUsd: number;
  implementationCostUsd: number;
}

export interface TicketRunRef {
  id: string;
  planTicketId: string | null;
  status: RunStatus;
}

// The kind a held ticket was planned as.
export interface HeldTicketKinds {
  plannedType: PlanTicketType | null;
}

// Why a queued run waits: the reason as the human must fix it, and its code (D150).
export interface RunBlock {
  reason: string;
  code: RunBlockedCode;
}

// How runs left running end when their Runner does not report them.
export interface RunInterruption {
  reason: string;
  at: Date;
}

// A person's Runner that connected (D175): their memberships still there, in every tenant of
// theirs, and the runs it still holds — of any of them.
export interface RunnerArrival {
  userId: string;
  owners: OwnerRef[];
  runs: ReportedRun[];
}

// A run left running by an earlier process of the service, with what its preparation reads and when
// it started.
export interface RunningRun extends PlannableRun {
  startedAt: Date;
}

// A run's status and owner, as a cancel or a removal reads them.
export interface RunStatusOf {
  status: RunStatus;
  ownerId: string;
}

// A batch of a run's numbered lines as the columns of `run_logs`, one list per column, each line at
// the same index in every list: what INSERT … SELECT FROM UNNEST writes, one parameter per column
// whatever the batch's size.
export interface RunLogColumns {
  seqs: number[];
  kinds: LogKind[];
  messages: string[];
  nested: boolean[];
  details: (string | null)[];
}
