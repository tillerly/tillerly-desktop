import type {
  BuilderStepName,
  BuilderStepStateName,
  BuilderTicketStatusName,
  HumanActionAuthorName,
  PromptAgent,
  PromptBlockOrigin,
  PromptPartName,
  SeededAgent,
  SeededLogKind,
  SessionPromptKind,
  TenantKind,
  OrganizationRole,
  StartFailureKindName,
  SystemTheme,
} from './support.types';
import type { ChildProcess } from 'node:child_process';

// What the tests read of the API's views to set a test up: the fields they use, nothing else. The
// tests import nothing of the API — they see it as the browser does, over HTTP.
export interface ConnectorRow {
  id: string;
  key: string;
  credential: object | null;
}

export interface ProjectRow {
  id: string;
  name: string;
  codeHostRepo: string | null;
  // Its repository's git remote: a worktree of its clone is the project's.
  remoteUrl: string | null;
  // The member's schedule of its triage: off (null), or every N hours.
  triage: { everyHours: number | null };
}

// A page of a project's branches as GET /projects/:id/branches answers it: their names, and the cursor
// of the next page, null on the last.
export interface BranchPageRow {
  branches: { name: string }[];
  nextCursor: string | null;
}

// A page of the repositories a code host offers to import, as GET /projects/import answers it: their
// slugs, and the cursor of the next page, null on the last.
export interface ImportablePageRow {
  repositories: { slug: string }[];
  nextCursor: string | null;
}

// An actor's Default prompt, as the library shows it: its two parts and their revisions.
export interface DefaultPromptRow {
  core: string;
  instructions: string;
  coreRevision: string;
  instructionsRevision: string;
}

// One of the member's open Custom prompts, as the library lists it.
export interface PromptSummaryRow {
  id: string;
  name: string;
  latestVersion: number | null;
  fromFirstVersion: boolean;
}

// The version a member's sessions of an actor run.
export interface ActiveVersionRow {
  promptId: string;
  versionId: string;
  number: number;
  name: string;
}

// One actor's part of the library (GET /prompts).
export interface ActorPromptsRow {
  actorType: PromptAgent;
  default: DefaultPromptRow;
  prompts: PromptSummaryRow[];
  active: ActiveVersionRow | null;
  placeholders: string[];
}

export interface PromptLibraryRow {
  actors: ActorPromptsRow[];
}

// A Custom prompt's draft, and when it last changed: what its next save expects.
export interface PromptDraftRow {
  text: string;
  updatedAt: string;
}

// A version of a Custom prompt; its text when it is read alone, saved or restored.
export interface PromptVersionRow {
  id: string;
  number: number;
  description: string | null;
  text?: string;
}

// A Custom prompt as GET /prompts/:id, POST /prompts and PATCH /prompts/:id answer it.
export interface PromptRow {
  id: string;
  actorType: PromptAgent;
  name: string;
  originRevision: string | null;
  fromFirstVersion: boolean;
  archived: boolean;
  draft: PromptDraftRow;
  versions: PromptVersionRow[];
}

// A Default prompt's revision, as GET /prompt-revisions/:hash answers it.
export interface PromptRevisionRow {
  actorType: PromptAgent;
  part: PromptPartName;
  text: string;
}

// A plan as POST /plans answers it: its id, and the planner's first turn, queued.
export interface PlanRow {
  id: string;
  activeRun: { id: string } | null;
}

// A Builder ticket as POST /builder-tickets answers it: its id, and the key it was started for.
export interface BuilderTicketRow {
  id: string;
  key: string;
}

// A ticket a resolver would have claimed, put in the stack's database by a test: the dashboard has no
// form for one.
export interface SeededTicket {
  key: string;
  projectId: string;
  // needs_human for a ticket a stopped session waits on (D159).
  status: 'pushed' | 'pr_open' | 'needs_human';
  branch: string;
  pullRequestId: number | null;
  // The newest comment a review session was started for, as the code host's adapter wrote it — a
  // bare id for one written before the cursors were opaque; none by default.
  reviewCommentCursor?: string;
  // The head commit of its pull request, as the pull request sync would have read it: the commit whose
  // builds the build sync follows; none by default.
  headCommit?: string;
}

// A host and a port a confined session's commands asked for, as its Runner reported it (D133).
export interface SeededDestination {
  host: string;
  port: number;
  connections: number;
  refused: 'unreachable_host' | 'loopback' | 'link_local' | 'not_allowed' | null;
}

// A resolver's session of the member that ended in its sandbox, put in the stack's database by a
// test: the stack runs no Runner to report one.
export interface SeededSession {
  id: string;
  harnessVersion: string;
  destinations: SeededDestination[];
  otherDestinations: number;
}

// A resolver's session of the member that succeeded, with the prompt it ran as the API's start of
// it records it: a version of their Custom prompt of the resolver, or its Default prompt with the
// revisions of its parts; or, before versions, a first-version Custom prompt (custom_prompt).
export interface SeededPromptedSession {
  id: string;
  versionId: string | null;
  coreRevision: string | null;
  instructionsRevision: string | null;
  firstVersion: boolean;
}

// The prompt of a session as GET /runs/:id answers it: its kind, and what each kind names.
export interface SessionPromptViewRow {
  kind: SessionPromptKind;
  promptId?: string;
  name?: string;
  number?: number;
  coreRevision?: string | null;
  instructionsRevision?: string | null;
}

// A session as GET /runs/:id answers it, as far as the prompt it ran.
export interface SessionPromptRow {
  id: string;
  prompt: SessionPromptViewRow;
}

// The prompt a plan's planner conversation started with, as plan_conversation_prompts holds it.
export interface ConversationPromptRow {
  versionId: string | null;
  coreRevision: string | null;
  defaultInstructionsRevision: string | null;
}

// A planner's session of the member that never started: its Runner refused its job, as the API's
// ending of it writes its error (D137).
export interface SeededRefusedSession {
  id: string;
  error: string;
}

// The member's paired Runner as its last hello left it, put in the stack's database by a test: the
// stack runs no Runner.
// An MCP server the member's harness authorizes itself, as their Runner's report names it: its name
// in `claude mcp list` and its status there.
export interface ReportedServer {
  name: string;
  status: 'connected' | 'needs_login' | 'failed';
}

export interface SeededRunner {
  name: string;
  version: string;
  protocolVersion: number;
}

// What a Runner started and not paired is given when it asks to be paired (D75): the code it prints,
// and the secret it asks with.
export interface PairingAsked {
  code: string;
  secret: string;
}

// A repository a Runner finds directly in its member's folder, the shape of the Runner's protocol:
// its folder's name and path, its remote, and its default branch.
export interface ListedRepositoryRow {
  name: string;
  path: string;
  remoteUrl: string | null;
  baseBranch: string | null;
}

// What a Runner lists of its member's folder: the folder, and the repositories directly in it.
export interface ListedFolderRow {
  root: string;
  repositories: readonly ListedRepositoryRow[];
}

// A worktree as a Runner lists it on its machine, the shape of the Runner's protocol.
export interface ListedWorktreeRow {
  id: string;
  layout: 'slot';
  path: string;
  folder: string;
  slot: number;
  clone: string;
  repository: string;
  remoteUrl: string | null;
  branch: string;
  changedAt: string;
  uncommitted: boolean;
  notPushed: number;
  unread: null;
}

// An icon of the dashboard's web manifest (public/site.webmanifest), as the browser reads it.
export interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

// The ink and the type a page of the dashboard is set in, read from its computed style.
export interface PageType {
  background: string;
  color: string;
  fontSize: string;
  fontFamily: string;
  mono: string;
}

// What a Step of a seeded Builder ticket holds: its session, the commit it is about.
export interface SeededStepDetail {
  runId?: string;
  commit?: string;
}

export interface SeededStep {
  state: BuilderStepStateName;
  detail: SeededStepDetail;
}

// A Builder ticket of the member, put in the stack's database by a test in the state it needs: the
// stack runs no Runner to move its Steps. The Steps it does not name are pending.
export interface SeededBuilderTicket {
  key: string;
  summary: string;
  projectId: string;
  status: BuilderTicketStatusName;
  // Its plan, when a test reassigns it: Reassign moves a ticket with its plan.
  planId: string | null;
  steps: Partial<Record<BuilderStepName, SeededStep>>;
}

// A line of a seeded session's log.
export interface SeededLogLine {
  kind: SeededLogKind;
  message: string;
}

// A resolver's session of the member that succeeded, with the lines of its log.
// A session of the member that succeeded some days ago, by the agent of its kind, with its cost.
export interface SeededFinishedSession {
  id: string;
  daysAgo: number;
  actorType: SeededAgent;
  costUsd: number;
}

export interface SeededSessionLog {
  id: string;
  lines: SeededLogLine[];
}

// A human action of the member, put in the stack's database as an agent's tool would have written
// it: the stack runs no Runner, so no agent asks.
export interface SeededHumanAction {
  projectId: string;
  actorType: HumanActionAuthorName;
  slot: number;
  ticketKey: string | null;
  pullRequestId: number | null;
  message: string;
  done: boolean;
}

// A question of the planner, put in the stack's database as its ask_questions tool would have written
// it: the stack runs no Runner, so no planner asks.
export interface SeededPlanQuestion {
  planId: string;
  question: string;
  recommendation: string;
  why: string;
  options: readonly string[];
}

// A triage of the member that succeeded on a project, with the bugs it filed: what the
// stack, with no Runner, cannot bring one to.
export interface SeededTriage {
  id: string;
  projectId: string;
  bugs: readonly string[];
}

// A super admin as POST /api/platform/super-admins answers it: the link they choose their password by.
export interface CreatedSuperAdminRow {
  url: string;
}

// A block of the member's library, as GET /api/prompt-blocks answers it.
export interface PromptBlockRow {
  id: string;
  origin: PromptBlockOrigin;
  name: string;
  description: string | null;
  actors: PromptAgent[];
  text: string;
}

// A built-in block, as /api/platform/prompt-blocks answers it.
export interface BuiltinPromptBlockRow {
  id: string;
  name: string;
  description: string;
  actors: PromptAgent[];
  text: string;
  position: number;
  updatedAt: string;
}

// A RunBlocked of a session, as the outbox holds it (D150).
export interface SessionBlock {
  code: string;
  withReason: boolean;
}

// What a test reads of GET /api/outcomes (D149): whose figures, the period's tickets merged
// through the Builder with each bucket's, and the breakdown's rows.
export interface OutcomesRow {
  subject: { kind: string; id: string; name: string | null };
  current: {
    from: string;
    to: string;
    totals: { merged: number };
    series: { start: string; figures: { merged: number } }[];
  };
  previous: { from: string; to: string };
  breakdown: { subject: { id: string }; figures: { merged: number } }[];
}

// A team of the organization, as GET /api/teams answers it: its members by email.
export interface TeamRow {
  id: string;
  name: string;
  members: { memberId: string; email: string }[];
}

// A stay of a member in a team (D151), oldest first: whether they left it since.
export interface TeamStay {
  left: boolean;
}

// A person's member in a tenant (D174): the tenant's kind, and the role they have in an organization.
export interface Membership {
  kind: TenantKind;
  role: OrganizationRole | null;
}

// A question the Runner app asked before an action, as its dialog said it.
export interface AskedQuestion {
  title: string;
  detail: string;
}

// A command of the Runner the Runner app ran, as the fake Runner kept it: its arguments, and the
// variables it was given a value for, by their names.
export interface FakeRunnerCommand {
  args: string[];
  given: string[];
}

// A session the fake Runner says it runs.
export interface FakeRunnerSession {
  runId: string;
  tickets: string[];
}

// What the fake Runner keeps of its service (e2e/vendors/fake-runner.mts).
export interface FakeRunnerState {
  installed: boolean;
  enabled: boolean;
  variables: string[];
  sessions: FakeRunnerSession[];
  serving: number | null;
}

// A resolver's session that stopped on a ticket with its questions (D159), as the resolver's
// ask_questions tool would have written it: the stack runs no Runner, so no resolver asks.
// A notification of the system the Runner app showed (D158): its words, from the app's bundle.
export interface ShownNotification {
  title: string;
  body: string;
}

// The Runner app's file on the machine (<dataDir>/runner/app.json), as far as a test reads it.
// A line of a job's Policy the machine confirms (D160): a command, or a command secret's variable and
// command.
export interface MachineLine {
  variable: string | null;
  command: string;
}

// A job of the Runner waiting for its machine's confirmation, as its control socket says it.
export interface ConfirmationAskedOfMachine {
  id: string;
  runId: string;
  tickets: string[];
  lines: MachineLine[];
  askedAt: string;
  // Why its lines are asked (D160): its Policy, or a Permission request allowed; none from a Runner of an
  // earlier version, read as its Policy.
  reason?: 'policy' | 'permission_request';
}

// A line the machine confirmed, kept until removed.
export interface MachineConfirmedLine extends MachineLine {
  id: string;
  confirmedAt: string;
}

// What the fake Runner holds of its machine's confirmations: the jobs waiting, the lines kept.
export interface FakeRunnerConfirmations {
  asking: ConfirmationAskedOfMachine[];
  confirmed: MachineConfirmedLine[];
}

// A notification the member's Runner app hears on GET /api/runner/notifications (D158): the shape
// of the Runner's protocol.
export interface HeardNotification {
  kind:
    | 'human_action'
    | 'build_failed'
    | 'pull_request_opened'
    | 'session_failed'
    | 'permission_request'
    | 'waiting';
  ticketKey: string | null;
  title: string | null;
  link: string;
  count: number | null;
  // Whose work it is (D175): the person's app hears every tenant of theirs, each named.
  tenant: WorkTenantRow | null;
}

// A human action opened for the member as the API's write opens one: its row and its
// HumanActionOpened in the outbox, not handled yet.
export interface SeededOpenedAction {
  projectId: string;
  ticketKey: string;
  message: string;
}

export interface SeededStoppedSession {
  projectId: string;
  ticketKey: string;
  // The pull request its ticket has already, when its session followed one up; none by default.
  pullRequestId?: number;
  tried: string;
  questions: SeededStopQuestion[];
}

// A resolver's session that failed on its ticket (D159), as SessionFailureListener leaves it: the kind
// of its failure and its Runner's words.
export interface SeededFailedSession {
  projectId: string;
  ticketKey: string;
  failureKind: 'servers_missing' | 'job_refused';
  failure: string;
}

// A resolver's session that failed on its ticket (seedFailedSession), its run with the folders its Runner
// said it was refused (D206).
export interface SeededFolderRefusal {
  runId: string;
  projectId: string;
  ticketKey: string;
  failure: string;
  folders: { kind: 'link' | 'cache'; path: string }[];
}

export interface SeededStopQuestion {
  question: string;
  recommendation: string;
  why: string;
  options: string[];
}

// A running session of the member's Resolver and a Permission request it asked (D154), put in the
// stack's database by a test: the stack runs no Runner to post one.
export interface SeededPermissionRequest {
  runId: string;
  requestId: string;
  target: string;
}

// A ticket a seeded session worked on, as it is now: its status, and how long ago it last changed.
export interface SessionTicketSeed {
  key: string;
  status: 'in_progress' | 'pushed';
  changedMinutesAgo: number;
}

// The tickets a seeded session worked on, claimed on a project of the member's, each linked to it.
export interface SeededSessionTickets {
  runId: string;
  projectId: string;
  tickets: readonly SessionTicketSeed[];
}

// A Permission request as the Runner posts it (POST /api/runner/runs/:id/permission-requests).
export interface AskedPermissionRow {
  id: string;
  kind: 'command';
  target: string;
  detail: string | null;
}

// A Permission request as GET /api/permission-requests answers it: what the test reads.
export interface PermissionRequestRow {
  id: string;
  runId: string;
  kind: string;
  target: string;
  status: string;
  answer: string | null;
  alwaysOffered: boolean;
}

// A refusal of the API, as it answers one: its code, and its message in English.
export interface RefusalRow {
  code: string;
  message: string;
}

// A refusal of the API, as a test reads it: its status and its code.
export interface Refusal {
  status: number;
  code: string;
}

// A tenant of GET /api/me: the person's own, or their organization, and their member in it (D69).
export interface MeTenantRow {
  id: string;
  memberId: string;
  kind: TenantKind;
  name: string | null;
  role: OrganizationRole | null;
}

// What a test reads of GET /api/me: the tenants of the person signed in.
export interface MeRow {
  tenants: MeTenantRow[];
}

// A mail the stack's API sent, as Mailpit keeps it: its subject and its text.
export interface MailboxMessage {
  subject: string;
  text: string;
}

// What Mailpit's API answers a search (GET /api/v1/search), as far as the tests read it.
export interface MailpitSearch {
  messages: { ID: string; Subject: string; To: { Address: string }[] }[];
}

// What Mailpit's API answers of one message (GET /api/v1/message/:id).
export interface MailpitMessage {
  Subject: string;
  Text: string;
}

// A Runner's claim of its pairing (D75, D175), as the Runner's protocol states it
// (`pairingClaimAnswerSchema`), which the end-to-end tests may not import (`npm run boundaries`: the
// API's contracts only): pending, or paired with its token and whose Runner it is — its person, and
// the same name as `memberName` for an older Runner.
export interface ClaimedPairingRow {
  status: 'pending' | 'paired';
  token?: string;
  memberName?: string;
  personName?: string;
}

// A tenant as a person's Runner names it (D175): its id, and "Personal" or the
// organization's name.
export interface WorkTenantRow {
  id: string;
  name: string;
}

// The local stack: the machine's home — its application's folder is data/ —, this machine's
// API's URL on the loopback, the end-to-end tests' keychain file, PostgreSQL's socket's folder, and the
// bench's process.
export interface LocalStack {
  home: string;
  url: string;
  keychain: string;
  socket: string;
  service: ChildProcess;
}

// A run of the Runner the application carries, to its end: its exit code — none when it was stopped
// for not ending —, and all it said.
export interface CarriedRunnerRun {
  code: number | null;
  output: string;
}

// A start of this machine's API that failed, as a test writes it: what failed, its first line,
// and the name of the copy under backups/ — none when none was taken.
export interface FailedStart {
  kind: StartFailureKindName;
  firstLine: string;
  copy: string | null;
}

// A machine whose start failed: its home, and the copy's path.
export interface FailedMachine {
  home: string;
  copy: string | null;
}

// A machine whose start waits for the system's keychain: its home, and its keychain unlocked.
export interface WaitingMachine {
  home: string;
  unlock: () => void;
}

// An event a fake Runner heard on its stream (GET /api/runner/events, D194): its name and its data,
// parsed — a job, a cancel, what a page asked of it.
export interface HeardRunnerEvent {
  event: string;
  data: HeardEventData;
}

// The data of an event a fake Runner heard: an ask's — when it was asked, by the API's clock, and the
// tenant whose page asked it —, a cancel's run, or a job's run and the working area it names.
export interface HeardEventData {
  askedAt?: string;
  tenantId?: string;
  runId?: string;
  workspace?: HeardWorkspace;
}

// The working area a job a fake Runner heard names: a plan's repositories, or one project.
export interface HeardWorkspace {
  kind: string;
  project?: HeardCheckoutProject;
  repositories?: HeardCheckoutProject[];
}

// A project as a job names it to the Runner: what it clones from, and the SSH key of its code host
// account its git runs with — null, the machine's git login.
export interface HeardCheckoutProject {
  name: string;
  cloneUrl: string | null;
  sshKeyPath: string | null;
}

// A run a Runner holds, as its hello reports it: its id and its run token.
export interface ReportedRunRow {
  runId: string;
  runToken: string;
}

// A session left running, as its Runner holds it (D194): its id, and the token its Runner reports it
// with.
export interface SeededRunningSession {
  id: string;
  runToken: string;
}

// How a test films and themes the app it starts: its video's size, and the theme its windows are given
// — one the test names, or none, the system's (nativeTheme) then reaching them.
export interface AppLook {
  video: { width: number; height: number };
  colorScheme: SystemTheme | null;
}
