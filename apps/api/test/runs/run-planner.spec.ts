import type { TenantsService } from '../../src/tenants/tenants.service';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadApiPaths } from '../../src/config/api-paths';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { AppConfig } from '../../src/config/config.interface';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import type { VendorConnectorPresence } from '../../src/connectors/vendors/vendors.interface';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { BitbucketClient } from '../../src/providers/atlassian/code-host/bitbucket.client';
import { JiraClient } from '../../src/providers/atlassian/tracker/jira.client';
import type { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { JIRA_KEY_EXAMPLE } from '../../src/providers/atlassian/tracker/jira.constants';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { BUILDKITE_CONFIGURED, ciProviders } from './ci-fixtures';
import {
  BITBUCKET_CI_CONFIG_FILES,
  BITBUCKET_NAME,
} from '../../src/providers/atlassian/code-host/bitbucket.constants';
import { CLAUDE_RULES_FILES } from '@tillerly/runner/protocol/harnesses/claude/claude.constants';
import type { RunConnectorsService } from '../../src/connectors/run-connectors.service';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { ProjectConnections, ProjectRecord } from '../../src/projects/projects.interface';
import { CheckoutPlaceholdersUtils } from '../../src/projects/utils/checkout-placeholders.utils';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import type {
  ActivePromptVersionRecord,
  EffectivePrompt,
} from '../../src/custom-prompts/custom-prompts.interface';
import type { CustomPromptsService } from '../../src/custom-prompts/custom-prompts.service';
import { PromptTemplatesService } from '../../src/runs/planning/prompt-templates.service';
import { NO_PROMPT_RECORDED } from './run-prompt-fixtures';
import { ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import type { ActorType } from '../../src/actors/actors.types';
import { RunPlannerService } from '../../src/runs/planning/run-planner.service';
import type { RunPlanWorkRepository } from '../../src/runs/run-plan-work.repository';
import type { RunViewsRepository } from '../../src/runs/views/run-views.repository';
import { NO_GUIDE, OWNER_IN_NO_TEAM } from '../../src/runs/planning/planning.constants';
import { SessionReadinessService } from '../../src/runs/planning/session-readiness.service';
import { SessionTargetPartsService } from '../../src/runs/planning/session-target-parts.service';
import { ProjectSessionTargetService } from '../../src/runs/planning/project-session-target.service';
import { ProjectPromptService } from '../../src/runs/planning/project-prompt.service';
import { ProjectWorkspaceService } from '../../src/runs/planning/project-workspace.service';
import { ResolverTargetStrategy } from '../../src/runs/planning/strategies/resolver-target.strategy';
import { TriageTargetStrategy } from '../../src/runs/planning/strategies/triage-target.strategy';
import { PlannerSessionTargetService } from '../../src/runs/planning/planner-session-target.service';
import { PublisherSessionTargetService } from '../../src/runs/planning/publisher-session-target.service';
import { OnceUtils } from '../../src/runs/planning/utils/once.utils';
import { ResolverTicketUtils } from '../../src/runs/planning/utils/resolver-ticket.utils';
import { SessionReadinessRulesUtils } from '../../src/runs/planning/utils/session-readiness-rules.utils';
import { DocumentationPagesUtils } from '../../src/runs/planning/utils/documentation-pages.utils';
import type { PlannableRun, PlannerTurn, RunPrompt } from '../../src/runs/runs.interface';
import type { RunPlan } from '../../src/runs/planning/planning.interface';
import type {
  PlannedJob,
  RenderedPrompt,
  RenderInput,
  RunJob,
} from '@tillerly/runner/protocol/runs/runs.interface';
import { NewTicketFieldsUtils } from '../../src/runs/utils/new-ticket-fields.utils';
import { PlannerPromptUtils } from '../../src/runs/planning/utils/planner-prompt.utils';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';
import { ProjectTargetRulesUtils } from '../../src/runs/planning/utils/project-target-rules.utils';
import { RunOwnerRulesUtils } from '../../src/runs/planning/utils/run-owner-rules.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import { SessionPolicyUtils } from '../../src/runs/planning/utils/session-policy.utils';
import { SessionToolsUtils } from '../../src/runs/planning/utils/session-tools.utils';
import { TicketSelectionUtils } from '../../src/runs/planning/utils/ticket-selection.utils';
import { TriageWindowUtils } from '../../src/runs/planning/utils/triage-window.utils';
import {
  connectionOf,
  documentationOf,
  projectRecord,
  ticketsOf,
} from '../projects/project-fixtures';
import type { HarnessGuarantees } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { HarnessServer } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { RunConnectorsInput } from '../../src/connectors/connectors.interface';
import type { Runner } from '../../src/runs/runner.port';
import type { MembersService } from '../../src/members/members.service';
import type { ProjectsService } from '../../src/projects/projects.service';
import type { TriageScheduleQueriesService } from '../../src/triage-schedules/triage-schedule-queries.service';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import { checkoutRequestSchema } from '@tillerly/runner/protocol/projects/projects.validators';
import { SessionTicketsUtils } from '../../src/runs/planning/utils/session-tickets.utils';
import type { TicketRecord } from '../../src/work/work.interface';
import type { TicketsService } from '../../src/work/tickets/tickets.service';
import type { OwnerRef, TenantRef } from '../../src/tenancy/tenancy.interface';
import type { SessionPolicyGrants } from '../../src/policies/policies.interface';
import type { PolicyQueriesService } from '../../src/policies/policy-queries.service';
import { PolicyPromptUtils } from '../../src/policies/utils/policy-prompt.utils';
import type { RunnerWait } from '../../src/runners/runners.interface';
import {
  cloneAt,
  localRunnerOver,
  ScriptHarnessAdapter,
} from '@runner/test/sessions/local-runner-fixtures';
import { OWNER } from '../tenancy/owner-fixtures';
import { deliveryTicket } from '../reassign/reassign-fixtures';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// RunPlannerService.prepare: the plain job of a ready run, its prompt's paths filled by the Runner,
// its connectors and tools from its projects' roles, prompts that name no vendor and speak of the
// roles, a policy its harness cannot guarantee, the agents the code's, and the prompt a session
// runs — its actor's Default prompt, or its owner's active version read when it starts.

// A live object, as the readiness of a harness holds its descriptor: it must never reach the job. It
// guarantees every policy, unless a test says what it cannot.
class LiveDescriptor {
  readonly key = 'claude';
  readonly readsUsage = true;
  readonly rulesFiles = CLAUDE_RULES_FILES;
  constructor(
    readonly guarantees: HarnessGuarantees = {
      files: ['read', 'edit_worktrees'],
      shell: ['none', 'confined'],
      git: ['none', 'history', 'own_branches'],
    },
  ) {}
  serverStatusOf(): never {
    throw new Error('not called');
  }
}

// The renderer of the run planner, keeping what it was asked to render: the variables of a session
// as the planner chose them, last (the harness's words are filled first).
class RecordingRenderer extends PromptRendererUtils {
  readonly inputs: RenderInput[] = [];

  override render(input: RenderInput): RenderedPrompt {
    this.inputs.push(input);
    return super.render(input);
  }
}

const ATLASSIAN = {
  type: 'http' as const,
  url: 'https://mcp.example/atlassian',
  headers: { Authorization: 'Bearer atlassian-secret' },
};

const BINARY = '/usr/local/bin/claude';

let base: string;
let reposRoot: string;
let dataDir: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-run-planner-'));
  reposRoot = join(base, 'repos');
  dataDir = join(base, 'data');
  await mkdir(reposRoot, { recursive: true });
  // The clones of the repositories folder, found by their git remote.
  cloneAt(join(reposRoot, 'checkout'), 'git@bitbucket.org:acme/checkout.git');
  cloneAt(join(reposRoot, 'payments'), 'git@bitbucket.org:acme/payments.git');
});

afterEach(() => rm(base, { recursive: true, force: true }));

const ADRS = 'https://example.atlassian.net/wiki/spaces/ENG/pages/43/Decisions';
const DOMAIN = 'https://example.atlassian.net/wiki/spaces/ENG/pages/44/Domain+model';

// A repository with its three roles: its tickets on a Jira site, Confluence with its ADRs' index and
// its domain model, Datadog; a role the change names is its own, null for none.
const projectOf = (name: string, change: Partial<ProjectConnections> = {}): ProjectRecord => {
  const {
    tickets = ticketsOf({ label: name }),
    documentation = documentationOf({ adrLocation: ADRS, domainLocation: DOMAIN }),
    logs = connectionOf('logs', 'datadog'),
  } = change;
  return projectRecord(
    name,
    { tickets, documentation, logs },
    {
      id: `project-${name}`,
      path: join(reposRoot, name),
      remoteUrl: `git@bitbucket.org:acme/${name}.git`,
      codeHost: 'bitbucket',
      codeHostRepo: `acme/${name}`,
    },
  );
};

// What the member sets of an actor: how many of it run. Its prompt, permissions and timeout are
// the code's.
const configuration = (instances = 2) => ({ instances });

// The run's member's active versions, by actor, as CustomPromptsService.activeVersionOf answers them
// now: none unless a test activates one. And whose were asked for, in order.
let activeVersions: Partial<Record<ActorType, ActivePromptVersionRecord>> = {};
let activeVersionAskedFor: { owner: OwnerRef; actorType: ActorType }[] = [];

const CUSTOM_PROMPTS = {
  activeVersionOf: (owner: OwnerRef, actorType: ActorType) => {
    activeVersionAskedFor.push({ owner, actorType });
    return Promise.resolve(activeVersions[actorType] ?? null);
  },
} as unknown as CustomPromptsService;

// The prompts of the code, but for the actors given another one: a template the test names, in place
// of the Effective prompt's text — what the run records of it kept.
class PromptsOf extends PromptTemplatesService {
  constructor(private readonly own: Partial<Record<ActorType, string>>) {
    super(
      loadApiPaths(),
      new IntegrationsUtils(INTEGRATIONS),
      new DefaultPromptsUtils(loadApiPaths(), new EffectivePromptUtils()),
      new EffectivePromptUtils(),
      CUSTOM_PROMPTS,
    );
  }

  override promptOf(actorType: ActorType): string {
    return this.own[actorType] ?? super.promptOf(actorType);
  }

  override async templateOf(owner: OwnerRef, actorType: ActorType): Promise<EffectivePrompt> {
    const effective = await super.templateOf(owner, actorType);
    return {
      text: this.own[actorType] ?? effective.text,
      versionId: effective.versionId,
      coreRevision: effective.coreRevision,
      defaultInstructionsRevision: effective.defaultInstructionsRevision,
    };
  }
}

// What a run records of the code's Default prompt of its actor, as the files hold it now.
const defaultsOfCode = new DefaultPromptsUtils(loadApiPaths(), new EffectivePromptUtils());
const defaultPromptOf = (actorType: ActorType): RunPrompt => ({
  versionId: null,
  coreRevision: defaultsOfCode.coreRevisionOf(actorType).hash,
  defaultInstructionsRevision: defaultsOfCode.instructionsRevisionOf(actorType).hash,
});
const versionPromptOf = (actorType: ActorType, versionId: string): RunPrompt => ({
  versionId,
  coreRevision: defaultsOfCode.coreRevisionOf(actorType).hash,
  defaultInstructionsRevision: null,
});

// The run given, with what a test changes of it: a field the change names is its own, null
// included; every other field is the run's.
const changed = (run: PlannableRun, change: Partial<PlannableRun>): PlannableRun => {
  const {
    id = run.id,
    owner = run.owner,
    ownerName = run.ownerName,
    actorId = run.actorId,
    slot = run.slot,
    projectId = run.projectId,
    planId = run.planId,
    planTicketId = run.planTicketId,
    blockedReason = run.blockedReason,
    blockedCode = run.blockedCode,
    planOwnerId = run.planOwnerId,
    actor = run.actor,
    project = run.project,
    plan = run.plan,
    planTicket = run.planTicket,
    followUpTicket = run.followUpTicket,
  } = change;
  return {
    id,
    owner,
    ownerName,
    actorId,
    slot,
    projectId,
    planId,
    planTicketId,
    blockedReason,
    blockedCode,
    planOwnerId,
    actor,
    project,
    plan,
    planTicket,
    followUpTicket,
  };
};

// A run of Dora's triage that works on nothing yet, with what a test changes of it.
const runOf = (change: Partial<PlannableRun>): PlannableRun =>
  changed(
    {
      id: 'run-7',
      owner: OWNER,
      ownerName: 'Dora',
      actorId: 'actor-1',
      slot: 1,
      projectId: null,
      planId: null,
      planTicketId: null,
      blockedReason: null,
      blockedCode: null,
      planOwnerId: null,
      actor: { id: 'actor-1', type: 'triage', name: 'Triage', configuration: configuration() },
      project: null,
      plan: null,
      planTicket: null,
      followUpTicket: null,
    },
    change,
  );

// A triage session on a project (checkout unless said otherwise), with the default prompt.
const triageRun = (checkout = projectOf('checkout')) =>
  runOf({ projectId: checkout.id, project: checkout });

// A resolver session that implements a planned ticket (a Builder ticket's T1) on a project
// (checkout unless said otherwise), with the default prompt.
const resolverRun = (checkout = projectOf('checkout')) =>
  runOf({
    projectId: checkout.id,
    project: checkout,
    actor: {
      id: 'actor-2',
      type: 'resolver',
      name: 'Resolver',
      configuration: configuration(),
    },
    planTicketId: 'plan-ticket-1',
    planTicket: {
      planId: 'plan-1',
      ticketKey: 'ACME-12',
      position: 1,
      type: 'bug',
      title: 'Retry a declined payment',
      planTitle: 'Checkout retries',
      branch: null,
    },
  });

// A resolver session that answers the review of the pull request of a ticket it holds.
const followUpRun = () =>
  changed(resolverRun(), {
    planTicketId: null,
    planTicket: null,
    followUpTicket: {
      id: 'ticket-1',
      key: 'ACME-12',
      projectId: 'project-checkout',
      status: 'pr_open',
      branch: 'fix/ACME-12',
      pullRequestId: 41,
      headBuild: 'passed',
      failedBuilds: [],
      trackerSince: new Date('2026-10-14T07:25:36.000Z'),
    },
  });

// A first planner turn on a plan of two repositories.
const plannerRun = () =>
  runOf({
    planId: 'plan-1',
    actor: { id: 'actor-3', type: 'planner', name: 'Planner', configuration: configuration(1) },
  });

const PLANNER_TURN = (): PlannerTurn => ({
  id: 'plan-1',
  title: 'Checkout retries',
  epicKey: null,
  createEpic: false,
  harnessSessionId: null,
  conversationPrompt: NO_PROMPT_RECORDED,
  repositories: [projectOf('checkout'), projectOf('payments')],
  messages: [{ id: 'message-1', role: 'user', content: 'Retry on a timeout', runId: null }],
});

// A publisher run on a plan, with its own prompt: the target that reads the fewest other contexts.
const publisherRun = () =>
  runOf({
    planId: 'plan-1',
    actor: {
      id: 'actor-4',
      type: 'publisher',
      name: 'Publisher',
      configuration: configuration(1),
    },
    plan: {
      id: 'plan-1',
      title: 'Checkout retries',
      documentationProjectId: null,
      repositories: [],
    },
  });

// A publisher run on a plan of checkout, with no Documentation, and payments, documented.
const publisherOn = (documentationProjectId: string | null) => {
  const checkout = projectRecord('checkout', { tickets: ticketsOf({ label: 'checkout' }) });
  return changed(publisherRun(), {
    plan: {
      id: 'plan-1',
      title: 'Checkout retries',
      documentationProjectId,
      repositories: [checkout, projectOf('payments')],
    },
  });
};

// A Runner connected and ready, as far as the planner asks.
const CONNECTED = { waitOf: () => Promise.resolve(null) } as unknown as Runner;

// A Runner offline: a run waits for it, queued.
const AWAY = {
  waitOf: (): Promise<RunnerWait> =>
    Promise.resolve({ state: 'offline', reason: "Dora's machine (MacBook) is offline" }),
} as unknown as Runner;

// The keys of the connectors each prepared run asked to be ready, in order, and what of its owner's
// Runner's report each handed over with them.
let resolvedKeys: string[][] = [];
let resolvedWith: Pick<RunConnectorsInput, 'servers' | 'binaryPath'>[] = [];

// The servers the owner's Runner reported Claude Code authorizes.
const REPORTED: HarnessServer[] = [{ name: 'claude.ai Datadog', status: 'connected' }];
// Whose readiness each prepared run asked for.
let checkedWith: OwnerRef[] = [];
// Whose connectors, and so whose credentials, each prepared run asked for (D32).
let resolvedFor: OwnerRef[] = [];

// A member whose Policy gives nothing.
const NO_MEMBER_POLICY: SessionPolicyGrants = {
  tools: [],
  grants: { commands: [], destinations: [], secrets: [] },
};

// Whether the run's member is in a team (D51).
let teamRuleHolds = true;
// What the run's member's Policy gives its agent (D153), and for whom it was read.
let memberPolicy: SessionPolicyGrants = NO_MEMBER_POLICY;
let policyReadFor: { owner: OwnerRef; agent: ActorType }[] = [];
// How far back the run's member lets a triage of the project read, and whose window was read.
let windowHours = 24;
let windowOf: { owner: OwnerRef; projectId: string }[] = [];
// Where the run's member's projects come from (D48), and for whom it was read.
let projectsSource: ProjectsSource = 'folder';
let sourceOf: OwnerRef[] = [];
// The open tickets of the run's member on its project (D86), and for which slot they were read.
let openTickets: TicketRecord[] = [];
let ticketsReadFor: { projectId: string; slot: number }[] = [];
// The run's member's Buildkite connector: its files are a resolver's only with a credential.
let buildkitePresence: VendorConnectorPresence | null = BUILDKITE_CONFIGURED;
// The segment of a branch the project's tracker makes of a key: Jira's, the key as it is.
let branchSegmentOf = (key: string) => JiraClient.prototype.branchSegmentOf(key);

// What a triage's and a resolver's target read in these tests: the stand-ins a test gives.
interface ProjectTargetReads {
  planWork: RunPlanWorkRepository;
  views: RunViewsRepository;
  codeHosts: CodeHostsService;
  projectMapper: ProjectMapper;
  projects: ProjectsService;
  tickets: TicketsService;
  parts: SessionTargetPartsService;
  checkoutPlaceholders: CheckoutPlaceholdersUtils;
  renderer: PromptRendererUtils;
  ticketFields: NewTicketFieldsUtils;
  blocked: BlockedUtils;
  triageSchedules: TriageScheduleQueriesService;
}

// A triage's and a resolver's target as RunsModule builds it (D193), over the reads a test gives: the
// project's rules, a strategy by session kind, the project's workspace and its prompt.
const projectTargetsOver = (reads: ProjectTargetReads): ProjectSessionTargetService => {
  const trackers = new TicketTrackersService(
    [
      // The segment of a branch and the key of the prompts' examples are Jira's own.
      {
        kind: 'jira',
        keyExample: JIRA_KEY_EXAMPLE,
        branchSegmentOf: (key: string) => branchSegmentOf(key),
      } as unknown as TicketTracker,
    ],
    new TrackerSitesUtils(new SiteUrlUtils()),
  );
  const selections = new TicketSelectionUtils(ciProviders());
  return new ProjectSessionTargetService(
    new ProjectTargetRulesUtils(reads.blocked),
    trackers,
    reads.projectMapper,
    new ProjectWorkspaceService(
      reads.projects,
      reads.tickets,
      reads.parts,
      new SessionTicketsUtils(new TicketBranchUtils()),
    ),
    new ProjectPromptService(
      reads.renderer,
      reads.parts,
      reads.codeHosts,
      trackers,
      reads.ticketFields,
      selections,
      new DocumentationPagesUtils(),
      reads.checkoutPlaceholders,
    ),
    selections,
    new OptionalUtils(),
    new TriageTargetStrategy(
      reads.views,
      reads.triageSchedules,
      new TriageWindowUtils(new DateFormatUtils()),
    ),
    new ResolverTargetStrategy(reads.planWork, new ResolverTicketUtils()),
  );
};

// The plan a planner turn talks about, as Planning's tables hold it now.
let plannerTurnNow: () => PlannerTurn = PLANNER_TURN;

beforeEach(() => {
  plannerTurnNow = PLANNER_TURN;
  activeVersions = {};
  activeVersionAskedFor = [];
  buildkitePresence = BUILDKITE_CONFIGURED;
  branchSegmentOf = (key: string) => JiraClient.prototype.branchSegmentOf(key);
  openTickets = [];
  ticketsReadFor = [];
  resolvedKeys = [];
  resolvedWith = [];
  checkedWith = [];
  resolvedFor = [];
  teamRuleHolds = true;
  memberPolicy = NO_MEMBER_POLICY;
  policyReadFor = [];
  windowHours = 24;
  windowOf = [];
  projectsSource = 'folder';
  sourceOf = [];
});

const plannerOver = (
  renderer: PromptRendererUtils = new PromptRendererUtils(),
  runner: Runner = CONNECTED,
  prompts: Partial<Record<ActorType, string>> = {
    publisher: 'Publish {{planTitle}}: {{ticketsGuide}} {{documentationGuide}}',
  },
  descriptor: LiveDescriptor = new LiveDescriptor(),
) => {
  const config = { publicHosts: ['tillerly.acme.example'] as readonly string[] } as AppConfig;
  const planWork = {
    plannerTurn: () => Promise.resolve(plannerTurnNow()),
    heldTicketKinds: () => Promise.resolve({ plannedType: null }),
  } as unknown as RunPlanWorkRepository;
  const views = {
    lastSucceededStart: () => Promise.resolve(null),
  } as unknown as RunViewsRepository;
  const harnesses = {
    selectedDescriptor: () => Promise.resolve(descriptor),
    readiness: (owner: OwnerRef) => {
      checkedWith.push(owner);
      return Promise.resolve({
        ok: true,
        status: 'ok',
        message: 'Ready',
        harnessId: 'harness-1',
        harnessKey: 'claude',
        descriptor,
        binaryPath: BINARY,
        servers: REPORTED,
        apiKey: 'sk-ant-secret',
        defaultModelKey: 'claude-sonnet',
        version: '2.1.280 (Claude Code)',
      });
    },
  } as unknown as HarnessesService;
  const connectors = {
    resolveForRun: ({ owner, keys, servers, binaryPath }: RunConnectorsInput) => {
      resolvedFor.push(owner);
      resolvedKeys.push(Array.from(keys));
      resolvedWith.push({ servers, binaryPath });
      return Promise.resolve({
        mcpServers: { atlassian: ATLASSIAN },
        harnessNames: { atlassian: 'Atlassian', datadog: 'claude.ai Datadog' },
        blockers: [],
      });
    },
  } as unknown as RunConnectorsService;
  const codeHosts = new CodeHostsService(
    [
      {
        connectorKey: 'bitbucket',
        hosts: ['bitbucket.org', '*.bitbucket.org'],
        sshCloneUrlOf: (slug: string) => `git@bitbucket.org:${slug}.git`,
        // What the prompt says of the code host is its adapter's own: Bitbucket's.
        name: BITBUCKET_NAME,
        ciConfigFiles: BITBUCKET_CI_CONFIG_FILES,
        pullRequestCreateUrl: BitbucketClient.prototype.pullRequestCreateUrl,
      } as unknown as CodeHost,
    ],
    new RepositoryUrlUtils(),
  );
  const projectMapper = new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper());
  const projects = {
    sourceOf: (owner: OwnerRef) => {
      sourceOf.push(owner);
      return Promise.resolve(projectsSource);
    },
  } as unknown as ProjectsService;
  const promptTemplates = new PromptsOf(prompts);
  const sessionTools = new SessionToolsUtils(new IntegrationsUtils(INTEGRATIONS));
  const checkoutPlaceholders = new CheckoutPlaceholdersUtils();
  const ticketFields = new NewTicketFieldsUtils();
  const blocked = new BlockedUtils();
  const parts = new SessionTargetPartsService(
    codeHosts,
    ciProviders(() => buildkitePresence),
    projectMapper,
    promptTemplates,
    sessionTools,
  );
  const projectTargets = projectTargetsOver({
    planWork,
    views,
    codeHosts,
    projectMapper,
    projects,
    tickets: {
      forResolver: (_owner: OwnerRef, projectId: string, slot: number) => {
        ticketsReadFor.push({ projectId, slot });
        return Promise.resolve({ open: openTickets, recentlyClosed: [] });
      },
    } as unknown as TicketsService,
    parts,
    checkoutPlaceholders,
    renderer,
    ticketFields,
    blocked,
    triageSchedules: {
      triageWindowOf: (owner: OwnerRef, projectId: string) => {
        windowOf.push({ owner, projectId });
        return Promise.resolve(windowHours);
      },
    } as unknown as TriageScheduleQueriesService,
  });
  const readiness = new SessionReadinessService(
    projectTargets,
    new PlannerSessionTargetService(
      planWork,
      projects,
      parts,
      checkoutPlaceholders,
      new PlannerPromptUtils(renderer),
      ticketFields,
      blocked,
    ),
    new PublisherSessionTargetService(projects, parts, renderer, blocked),
    { teamRuleHolds: () => Promise.resolve(teamRuleHolds) } as unknown as MembersService,
    {
      forSession: (owner: OwnerRef, agent: ActorType) => {
        policyReadFor.push({ owner, agent });
        return Promise.resolve(memberPolicy);
      },
    } as unknown as PolicyQueriesService,
    harnesses,
    connectors,
    runner,
    promptTemplates,
    renderer,
    sessionTools,
    new SessionPolicyUtils(new OptionalUtils()),
    new SessionReadinessRulesUtils(blocked, new RunOwnerRulesUtils(blocked)),
    blocked,
    new OnceUtils(),
  );
  return new RunPlannerService(config, codeHosts, readiness, new PolicyPromptUtils(), {
    workTenantOf: (tenant: TenantRef) => Promise.resolve({ id: tenant.tenantId, name: 'Acme' }),
  } as unknown as TenantsService);
};

// The tools a job grants, written server:tool by the name the harness knows the server by.
const granted = (job: PlannedJob): string[] =>
  job.policy.mcp.flatMap(({ server, harnessName, tools }) =>
    (tools ?? ['*']).map((tool) => `${harnessName ?? server}:${tool}`),
  );

const raise = (reason: string): never => {
  throw new Error(`The run is blocked: ${reason}`);
};

const readyPlan = async (
  run: PlannableRun,
  renderer: PromptRendererUtils = new PromptRendererUtils(),
): Promise<RunPlan> => {
  const preparation = await plannerOver(renderer).prepare(run);
  if (!preparation.ok) {
    throw new Error(`The run is blocked: ${preparation.reason}`);
  }
  return preparation.plan;
};

// Every string of a job, wherever it is: a string is its own, an object or a list holds those of its
// values, anything else holds none.
const stringsOf = (value: PlannedJob | object | string | number | boolean | null): string[] => {
  if (typeof value === 'string') {
    return [value];
  }
  if (value === null || typeof value !== 'object') {
    return [];
  }
  return Object.values(value).flatMap((entry) => stringsOf(entry));
};

// The job as the Runner receives it, its harness a script.
const startedOnThisMachine = (job: PlannedJob): RunJob => ({
  runId: job.runId,
  harnessKey: 'script',
  model: job.model,
  timeoutMs: job.timeoutMs,
  prompt: job.prompt,
  policy: job.policy,
  resumeSessionId: job.resumeSessionId,
  workspace: job.workspace,
  unreachableHosts: job.unreachableHosts,
  memberPolicy: job.memberPolicy,
  secrets: {
    harnessApiKey: job.secrets.harnessApiKey,
    mcpServers: job.secrets.mcpServers,
    runToken: 'run-token',
  },
  tenant: job.tenant,
  logSeq: 1,
});

// The checkout project as a triage's and a resolver's workspace names it.
const CHECKOUT_TO_CLONE = {
  id: 'project-checkout',
  name: 'checkout',
  remoteUrl: 'git@bitbucket.org:acme/checkout.git',
  cloneUrl: 'git@bitbucket.org:acme/checkout.git',
  baseBranch: 'develop',
  sshKeyPath: null,
};

// The workspace of a session on checkout's clone of the folder: the clone itself, or worktrees of it
// for the tickets given.
const repositoryWorkspace = () => ({
  kind: 'repository',
  source: 'folder',
  project: CHECKOUT_TO_CLONE,
});
const worktreesWorkspace = (tickets: { key: string; branch: string }[]) => ({
  kind: 'worktrees',
  source: 'folder',
  project: CHECKOUT_TO_CLONE,
  slot: 1,
  tickets,
});

const SESSIONS: [string, () => PlannableRun][] = [
  ['a triage session', triageRun],
  ['a resolver session', resolverRun],
  ['a follow-up of a resolver', followUpRun],
  ['a planner turn', plannerRun],
  ['a publisher run', publisherRun],
];

describe('RunPlannerService.prepare: the job of a ready run', () => {
  test.each(SESSIONS)(
    'Given %s, when its plan is built, then its job is plain data that survives JSON unchanged',
    async (_, run) => {
      const { job } = await readyPlan(run());

      expect(JSON.parse(JSON.stringify(job))).toStrictEqual(job);
    },
  );

  test.each(SESSIONS)(
    'Given %s, when its plan is built, then no string of its job is a path of this machine, not even where its harness is',
    async (_, run) => {
      const { job } = await readyPlan(run());

      const strings = stringsOf(job);
      expect(strings.filter((value) => value.startsWith('/'))).toEqual([]);
      expect(
        strings.filter(
          (value) =>
            value.includes(base) ||
            value.includes(reposRoot) ||
            value.includes(dataDir) ||
            value.includes(BINARY),
        ),
      ).toEqual([]);
      expect(job).not.toHaveProperty('binaryPath');
    },
  );

  test("Given a publisher run, when its plan is built, then the job names the harness by its key — the version its Runner reported kept beside it for the run (D133) —, the plan it works on, the hosts its commands never reach — its code host's (D87) and the control plane's (D94) —, and its secrets apart", async () => {
    const plan = await readyPlan(publisherRun());

    expect(plan).toStrictEqual({
      resolverCount: 1,
      planMessageIds: [],
      targetNote: null,
      harnessVersion: '2.1.280 (Claude Code)',
      prompt: defaultPromptOf('publisher'),
      planConversation: null,
      job: {
        runId: 'run-7',
        harnessKey: 'claude',
        model: 'claude-sonnet',
        timeoutMs: 30 * 60_000,
        prompt: `Publish Checkout retries: ${NO_GUIDE.tickets} ${NO_GUIDE.documentation}`,
        policy: {
          files: 'read',
          shell: 'none',
          git: { access: 'none' },
          mcp: [
            {
              server: 'workflow',
              harnessName: null,
              tools: ['get_plan_for_publish', 'record_published', 'record_publish_error'],
            },
            // Every session asks its member through the Runner (D154).
            { server: 'runner', harnessName: null, tools: ['ask_permission'] },
          ],
        },
        resumeSessionId: null,
        workspace: { kind: 'plan', source: 'folder', planId: 'plan-1', repositories: [] },
        unreachableHosts: ['bitbucket.org', '*.bitbucket.org', 'tillerly.acme.example'],
        memberPolicy: { commands: [], destinations: [], secrets: [] },
        // Whose work it is, as the person's Runner names it (D175).
        tenant: { id: 'organization-1', name: 'Acme' },
        secrets: { harnessApiKey: 'sk-ant-secret', mcpServers: { atlassian: ATLASSIAN } },
      },
    });
  });

  test.each([
    ['a triage session', triageRun, 'none'],
    ['a resolver session', resolverRun, 'confined'],
  ])(
    'Given %s, when its plan is built, then its job says whether its commands run confined',
    async (_, run, shell) => {
      const { job } = await readyPlan(run());

      expect(job.policy.shell).toBe(shell);
    },
  );

  test.each([
    ['a triage session', triageRun, repositoryWorkspace()],
    [
      'a resolver session',
      resolverRun,
      worktreesWorkspace([{ key: 'ACME-12', branch: 'fix/ACME-12' }]),
    ],
    [
      'a follow-up of a resolver',
      followUpRun,
      worktreesWorkspace([{ key: 'ACME-12', branch: 'fix/ACME-12' }]),
    ],
  ])(
    'Given %s, when its plan is built, then its workspace names its project, the working area it needs and, for a resolver, the ticket it is started for (D86)',
    async (_, run, workspace) => {
      const { job } = await readyPlan(run());

      expect(job.workspace).toStrictEqual(workspace);
    },
  );

  test("Given a project whose tracker makes its own segment of a key, when a resolver's plan is built, then its ticket's branch is that segment: the tracker its session resolved once", async () => {
    branchSegmentOf = (key: string) => `shop-${key.split('-')[1]}`;

    const { job } = await readyPlan(resolverRun());

    expect(job.workspace).toMatchObject({
      kind: 'worktrees',
      tickets: [{ key: 'ACME-12', branch: 'fix/shop-12' }],
    });
    expect(job.prompt).toContain('for example `ABC-12345: Handle a missing currency in mapper`');
  });

  test("Given a resolver whose member's Policy gives a command, a destination, a command secret and a tool of a custom server (D153), when its plan is built, then its job carries them for the Runner, the tool's connector is asked for the session, and its prompt names the variable, never a value", async () => {
    memberPolicy = {
      tools: [{ server: 'acme-tools', tools: null }],
      grants: {
        commands: ['gcloud auth print-access-token'],
        destinations: [{ host: 'localhost', port: 5432 }],
        secrets: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
      },
    };

    const { job } = await readyPlan(resolverRun());

    expect(job.memberPolicy).toStrictEqual(memberPolicy.grants);
    expect(resolvedKeys.at(-1)).toContain('acme-tools');
    expect(policyReadFor).toEqual([{ owner: OWNER, agent: 'resolver' }]);
    expect(job.prompt).toContain('`$GCP_TOKEN` is set in your environment');
    expect(job.prompt).toContain('`gcloud auth print-access-token` runs outside the sandbox');
  });

  test("Given a resolver whose slot holds tickets, when its plan is built, then its job carries those with a branch and the one it is started for, never another slot's, read for its project and slot (D86)", async () => {
    openTickets = [
      deliveryTicket({ key: 'ACME-7', slot: 1, branch: 'feat/ACME-7' }),
      deliveryTicket({ key: 'ACME-8', slot: 1, branch: null }),
      deliveryTicket({ key: 'ACME-9', slot: 2, branch: 'fix/ACME-9' }),
    ];

    const { job } = await readyPlan(resolverRun());

    expect(job.workspace).toMatchObject({
      tickets: [
        { key: 'ACME-7', branch: 'feat/ACME-7' },
        { key: 'ACME-12', branch: 'fix/ACME-12' },
      ],
    });
    expect(ticketsReadFor).toEqual([{ projectId: 'project-checkout', slot: 1 }]);
  });

  test.each([
    [
      'a triage session',
      triageRun,
      [{ server: 'runner', harnessName: null, tools: ['ask_permission'] }],
    ],
    [
      'a resolver session',
      resolverRun,
      [
        {
          server: 'runner',
          harnessName: null,
          tools: [
            'open_worktree',
            'sync_worktree',
            'push_branch',
            'remove_worktree',
            'ask_permission',
          ],
        },
      ],
    ],
  ])(
    "Given %s, when its plan is built, then it is granted the Runner's worktree tools only when it works on its tickets' repositories (D86), and ask_permission always (D154)",
    async (_, run, grants) => {
      const { job } = await readyPlan(run());

      expect(job.policy.mcp.filter((grant) => grant.server === 'runner')).toEqual(grants);
    },
  );

  test.each([
    ['a triage session', triageRun],
    ['a resolver session', resolverRun],
    ['a planner turn', plannerRun],
    ['a publisher run', publisherRun],
  ])(
    'Given %s of a member whose projects come from the code host, when its plan is built, then its workspace says so, read for its owner, and the Runner takes it as it is (D83)',
    async (_, run) => {
      projectsSource = 'code_host';
      const planned = run();

      const { job } = await readyPlan(planned);

      expect(job.workspace.source).toBe('code_host');
      expect(sourceOf).toEqual([planned.owner]);
      expect(checkoutRequestSchema.parse(job.workspace)).toStrictEqual(job.workspace);
    },
  );

  test("Given a planner turn, when its plan is built, then its workspace names the plan and its repositories, and its prompt each repository's place for the Runner", async () => {
    const { job } = await readyPlan(plannerRun());

    expect(job.workspace).toStrictEqual({
      kind: 'plan',
      source: 'folder',
      planId: 'plan-1',
      repositories: [
        {
          id: 'project-checkout',
          name: 'checkout',
          remoteUrl: 'git@bitbucket.org:acme/checkout.git',
          cloneUrl: 'git@bitbucket.org:acme/checkout.git',
          baseBranch: 'develop',
          sshKeyPath: null,
        },
        {
          id: 'project-payments',
          name: 'payments',
          remoteUrl: 'git@bitbucket.org:acme/payments.git',
          cloneUrl: 'git@bitbucket.org:acme/payments.git',
          baseBranch: 'develop',
          sshKeyPath: null,
        },
      ],
    });
    expect(job.prompt).toContain(
      '- `checkout` at `{{repositoryPath1}}` (code host repository acme/checkout,',
    );
    expect(job.prompt).toContain(
      '- `payments` at `{{repositoryPath2}}` (code host repository acme/payments,',
    );
  });

  test('Given a triage prompt that names the worktrees folder, when the run is prepared, then it waits for that setting, as the triage has none', async () => {
    const preparation = await plannerOver(new PromptRendererUtils(), CONNECTED, {
      triage: 'Work in {{repoPath}} and {{worktreesDir}}',
    }).prepare(triageRun());

    expect(preparation).toStrictEqual({
      ok: false,
      reason: 'The prompt needs these settings: worktreesDir',
      code: 'other',
      cancel: false,
    });
  });

  test("Given a run, when it is prepared, then the readiness it reads is its owner's, as their Runner reported it (D57, D73)", async () => {
    await readyPlan(triageRun());

    expect(checkedWith).toEqual([OWNER]);
  });

  test("Given a plan's turn, and the next turn once a Reassign moved the plan and its runs to Lucia, when each is prepared, then its connectors, and so its credentials, are asked for its run's owner (D32)", async () => {
    const LUCIA: OwnerRef = { tenantId: OWNER.tenantId, memberId: 'member-lucia' };

    await readyPlan(plannerRun());
    await readyPlan(
      changed(plannerRun(), {
        owner: LUCIA,
        ownerName: 'Lucia',
        planOwnerId: LUCIA.memberId,
      }),
    );

    expect(resolvedFor).toEqual([OWNER, LUCIA]);
  });

  test("Given its owner's Runner not connected, when a ready run is prepared, then it waits with the reason its Runner gives, coded by where the Runner is (D150), asked for its owner, before its harness is checked", async () => {
    const asked: OwnerRef[] = [];
    const away = {
      waitOf: (owner: OwnerRef): Promise<RunnerWait> => {
        asked.push(owner);
        return Promise.resolve({
          state: 'offline',
          reason: "Dora's machine (MacBook) is offline: open Tillerly Desktop on it",
        });
      },
    } as unknown as Runner;

    const preparation = await plannerOver(new PromptRendererUtils(), away).prepare(triageRun());

    expect(preparation).toStrictEqual({
      ok: false,
      reason: "Dora's machine (MacBook) is offline: open Tillerly Desktop on it",
      code: 'runner_offline',
      cancel: false,
    });
    expect(asked).toEqual([OWNER]);
    expect(checkedWith).toEqual([]);
  });

  test('Given a run whose member is in no team, when it is prepared, then it waits, before anything else is checked (D51)', async () => {
    teamRuleHolds = false;

    const preparation = await plannerOver().prepare(triageRun());

    expect(preparation).toStrictEqual({
      ok: false,
      reason: OWNER_IN_NO_TEAM,
      code: 'other',
      cancel: false,
    });
    expect(checkedWith).toEqual([]);
  });

  test('Given a session of a plan its member no longer owns — queued by its former owner as a Reassign moved the plan — when it is prepared, then it is dropped before anything else is checked', async () => {
    const reassigned = await plannerOver().prepare(
      runOf({
        planId: 'plan-1',
        planOwnerId: 'member-lucia',
        plan: { id: 'plan-1', title: 'Refunds', documentationProjectId: null, repositories: [] },
      }),
    );

    expect(reassigned).toStrictEqual({
      ok: false,
      reason:
        '"Refunds" was reassigned to another member: this session of Dora\'s has nothing left to do',
      code: 'other',
      cancel: true,
    });
    expect(checkedWith).toEqual([]);
    expect(
      await plannerOver().prepare(changed(triageRun(), { planOwnerId: OWNER.memberId })),
    ).toMatchObject({ ok: true });
  });

  test('Given a session of a plan its member no longer owns, when its member is also in no team, then it is dropped, not left waiting for a team it has nothing to do in', async () => {
    teamRuleHolds = false;

    const reassigned = await plannerOver().prepare(
      runOf({
        planId: 'plan-1',
        planOwnerId: 'member-lucia',
        plan: { id: 'plan-1', title: 'Refunds', documentationProjectId: null, repositories: [] },
      }),
    );

    expect(reassigned).toMatchObject({ ok: false, cancel: true });
  });
});

describe('The prompt the harness receives: the paths filled by the Runner, as before the port', () => {
  test.each([
    ['a triage session', triageRun, {}],
    [
      'a resolver session',
      resolverRun,
      { worktreesDir: () => join(reposRoot, 'checkout.tickets', 'slot-1') },
    ],
  ])(
    'Given %s with its default prompt, when the Runner starts its harness, then the prompt is the one the planner rendered with the paths, byte for byte',
    async (_, run, extra) => {
      // given: the job, and what the planner rendered it from
      const renderer = new RecordingRenderer();
      const { job } = await readyPlan(run(), renderer);
      const rendered = renderer.inputs.at(-1);
      const adapter = new ScriptHarnessAdapter("console.log('result')");

      // when
      await localRunnerOver({ adapter, reposRoot, dataDir }).run(startedOnThisMachine(job), {
        log: () => undefined,
        init: () => undefined,
      });

      // then: what one rendering with this machine's paths gave before the port
      const before = new PromptRendererUtils().render({
        template: rendered?.template ?? '',
        // The variables rendered, then the paths of this machine, a later one winning.
        variables: Object.fromEntries(
          Object.entries(rendered?.variables ?? {}).concat(
            [['repoPath', join(reposRoot, 'checkout')]],
            Object.entries(extra).map(([name, value]) => [name, value()]),
          ),
        ),
      });
      expect(before.missing).toEqual([]);
      expect(adapter.specs.map((spec) => spec.prompt)).toEqual([before.text]);
      expect(adapter.specs[0]?.prompt).toContain(join(reposRoot, 'checkout'));
      expect(adapter.specs[0]?.prompt).not.toMatch(/\{\{\s*(repoPath|worktreesDir)\s*\}\}/);
    },
  );

  test('Given a resolver session, when the Runner starts its harness, then the folder of its slot’s tickets’ repositories is named in the prompt where the Runner made it', async () => {
    const { job } = await readyPlan(resolverRun());
    const adapter = new ScriptHarnessAdapter("console.log('result')");

    await localRunnerOver({ adapter, reposRoot, dataDir }).run(startedOnThisMachine(job), {
      log: () => undefined,
      init: () => undefined,
    });

    expect(adapter.specs[0]?.prompt).toContain(
      `the path \`open_worktree\` answers for it (\`${join(reposRoot, 'checkout.tickets', 'slot-1')}/[TICKET-ID]\`)`,
    );
  });

  test("Given a planner turn, when the Runner starts its harness, then each repository's line names its path on this machine", async () => {
    const { job } = await readyPlan(plannerRun());
    const adapter = new ScriptHarnessAdapter("console.log('result')");

    await localRunnerOver({ adapter, reposRoot, dataDir }).run(startedOnThisMachine(job), {
      log: () => undefined,
      init: () => undefined,
    });

    expect(adapter.specs[0]?.prompt).toContain(
      `- \`checkout\` at \`${join(reposRoot, 'checkout')}\` (code host repository acme/checkout,`,
    );
    expect(adapter.specs[0]?.prompt).toContain(
      `- \`payments\` at \`${join(reposRoot, 'payments')}\` (code host repository acme/payments,`,
    );
    expect(adapter.specs.map(({ cwd, addDirs }) => ({ cwd, addDirs }))).toEqual([
      {
        cwd: join(dataDir, 'plans', 'plan-1'),
        addDirs: [join(reposRoot, 'checkout'), join(reposRoot, 'payments')],
      },
    ]);
  });
});

describe("RunPlannerService.prepare: the connectors and tools of a session come from its projects' roles", () => {
  test('Given a triage on a project with its three roles, when its plan is built, then it waits for Atlassian and Datadog, reads the logs, writes tickets, and never touches the documentation', async () => {
    const { job } = await readyPlan(triageRun());

    expect(resolvedKeys).toEqual([['atlassian', 'datadog']]);
    expect(resolvedWith).toEqual([{ servers: REPORTED, binaryPath: BINARY }]);
    expect(granted(job)).toEqual(
      expect.arrayContaining([
        'claude.ai Datadog:search_datadog_logs',
        'Atlassian:createJiraIssue',
        'Atlassian:searchJiraIssuesUsingJql',
      ]),
    );
    expect(granted(job)).not.toContain('Atlassian:getConfluencePage');
  });

  test('Given a follow-up of a ticket whose pull request is open, when its plan is built, then its session reads the comments on the tracker since the previous session on it started (D82)', async () => {
    const renderer = new RecordingRenderer();
    await readyPlan(followUpRun(), renderer);

    expect(renderer.inputs.at(-1)?.variables.ticketSelection).toContain(
      'Read the comments of ACME-12 on the ticket tracker, written after 2026-10-14T07:25:36.000Z',
    );
  });

  test("Given a triage of a member who reads 4 hours back, when its plan is built, then its prompt's window is theirs, read for them and that project", async () => {
    windowHours = 4;
    const renderer = new RecordingRenderer();
    await readyPlan(triageRun(), renderer);

    expect(renderer.inputs.at(-1)?.variables.triageWindow).toMatch(/\(4 hours\)$/);
    expect(windowOf).toEqual([{ owner: OWNER, projectId: projectOf('checkout').id }]);
  });

  test('Given a resolver session, when its plan is built, then it also waits for the code host, and its prompt names the base branch git gave', async () => {
    const renderer = new RecordingRenderer();
    await readyPlan(resolverRun(), renderer);

    expect(resolvedKeys).toEqual([['atlassian', 'bitbucket']]);
    expect(renderer.inputs.at(-1)?.variables).toMatchObject({
      baseBranch: 'develop',
      ticketProjectKey: 'ACME',
      ticketLabel: 'checkout',
    });
  });

  test('Given a planner turn, when its plan is built, then it only reads the documentation and the tickets of the repositories of the plan', async () => {
    const { job } = await readyPlan(plannerRun());

    expect(granted(job)).toContain('Atlassian:getConfluencePage');
    expect(granted(job)).toContain('Atlassian:getJiraIssue');
    expect(granted(job).filter((rule) => rule.includes(':create'))).toEqual([]);
    expect(granted(job)).not.toContain('Atlassian:executeWrite');
  });

  test('Given a triage on a project with no Logs connector, when it is prepared, then it waits for one instead of starting', async () => {
    const run = triageRun(projectOf('checkout', { logs: null }));

    const preparation = await plannerOver().prepare(run);

    expect(preparation).toStrictEqual({
      ok: false,
      reason:
        'checkout has no Logs connector: choose it on Settings › Projects, or cancel this run',
      code: 'other',
      cancel: false,
    });
  });
});

describe('RunPlannerService.prepare: the prompts name no vendor, the adapters and the descriptor do', () => {
  // The resolver's instructions as they read before the prompts named no vendor: the code host's
  // and the harness's words now come from the Bitbucket adapter and Claude Code's descriptor.
  const RESOLVER_BEFORE = [
    'hosted on Bitbucket as `acme/checkout`',
    'read the pull requests of the repository on Bitbucket. They are your only access to Bitbucket, and they are read-only.',
    'add the human action "Bitbucket API not reachable: <error>"',
    'compare it with the rules of the repository (`CLAUDE.md` and `.claude/`)',
    '6. You cannot write on Bitbucket, so the reviewer does not hear from you.',
    'B2. [RULES] Read `CLAUDE.md` and `.claude/` of the repository, if they exist.',
    'add the human action "open the PR from [BRANCH] to develop: https://bitbucket.org/acme/checkout/pull-requests/new?source=[BRANCH]"',
  ];

  test('Given the prompts of the code, when they are read, then they name no code host and no harness: placeholders do', () => {
    const prompts = new PromptsOf({});
    for (const actor of ['resolver', 'planner'] as const) {
      expect(prompts.promptOf(actor)).not.toMatch(/Bitbucket|bitbucket\.org|`CLAUDE\.md` and/);
    }
    expect(prompts.promptOf('resolver')).toContain('{{pullRequestCreateUrl}}');
    expect(prompts.promptOf('resolver')).toContain('{{harnessRulesFiles}}');
  });

  test("Given the prompts of the code, when they are read, then they speak no tracker's words nor a CI's files: the tracker's guide and the adapters do", () => {
    const prompts = new PromptsOf({});
    for (const actor of ['resolver', 'triage', 'planner', 'publisher'] as const) {
      expect(prompts.promptOf(actor)).not.toMatch(
        /In Progress|In Review|of type '?(Bug|Epic)|issue link|inward issue|ABC-12345|ACME-1234|bitbucket-pipelines|\.buildkite|\.github\/workflows|gitlab-ci|Jenkinsfile|`AGENTS\.md`, `\.claude\/`/,
      );
    }
    expect(prompts.promptOf('resolver')).toContain('{{ticketKeyExample}}');
    expect(prompts.promptOf('resolver')).toContain('{{ciConfigFiles}}');
    expect(prompts.promptOf('triage')).toContain('{{ticketKeyExample}}');
  });

  test("Given a resolver on Bitbucket with Jira and Buildkite, when its prompt is built, then the key of its examples is Jira's, its CI's files the adapters', and its tracker's words the guide's", async () => {
    const { job } = await readyPlan(resolverRun());

    expect(job.prompt).toContain(
      'Every message is one line of at most 50 characters after the `[TICKET-ID]: ` prefix, for example `ABC-12345: Handle a missing currency in mapper`',
    );
    expect(job.prompt).toContain(
      'its CI configuration (for example `bitbucket-pipelines.yml`, `.buildkite/`, `Jenkinsfile`) and its build files',
    );
    expect(job.prompt).toContain(
      'its instructions for agents and developers (`CLAUDE.md` and `.claude/`, `AGENTS.md`',
    );
    expect(job.prompt).toContain("mark it in progress there, as the ticket tracker's guide says");
    expect(job.prompt).toContain("transitioning it to 'In Progress'");
    expect(job.prompt).toContain(
      'For the ticket you take in Phase B, the branch `open_worktree` answers for it (B3).',
    );
    expect(job.prompt).not.toMatch(/\{\{(ticketKeyExample|ciConfigFiles|branchPrefix)\}\}/);
  });

  test("Given a resolver whose member has no credential on Buildkite, when its prompt is built, then its CI's files are its code host's and the common ones', not Buildkite's", async () => {
    buildkitePresence = null;

    const { job } = await readyPlan(resolverRun());

    expect(job.prompt).toContain(
      'its CI configuration (for example `bitbucket-pipelines.yml`, `Jenkinsfile`) and its build files',
    );
    expect(job.prompt).not.toContain('.buildkite/');
  });

  test("Given a resolver on Bitbucket and Claude Code, when its prompt is built, then it reads as before: the same instructions, the same pull request's URL", async () => {
    const { job } = await readyPlan(resolverRun());

    for (const line of RESOLVER_BEFORE) {
      expect(job.prompt).toContain(line);
    }
    expect(job.prompt).not.toMatch(/\{\{(codeHostName|pullRequestCreateUrl|harnessRulesFiles)\}\}/);
  });

  test("Given a planner turn on Claude Code, when its prompt is built, then the repository's rules are the harness's files, as before", async () => {
    const { job } = await readyPlan(plannerRun());

    expect(job.prompt).toContain("following the repository's rules (`CLAUDE.md` and `.claude/`)");
    expect(job.prompt).not.toContain('{{harnessRulesFiles}}');
  });
});

describe('RunPlannerService.prepare: the prompts speak of the roles, and the guides name the connectors', () => {
  test('Given a triage session, when its prompt is built, then it reads the guides of its logs and its ticket tracker, and names no vendor itself', async () => {
    const { job } = await readyPlan(triageRun());

    expect(job.prompt).toContain('The logs are on Datadog');
    expect(job.prompt).toContain('The ticket tracker is Jira');
    expect(job.prompt).toContain('"Created ABC-12345 for TimeoutError');
    // The skipped error is another's: its example cites no key, never the one just filed.
    expect(job.prompt).toContain('"Skipping ValidationError: already tracked by an open ticket"');
    expect(job.prompt.match(/ABC-12345/g)).toHaveLength(1);
    expect(job.prompt).toContain("6. Create a new bug, as the ticket tracker's guide says");
    expect(job.prompt).toContain("A bug is an issue of type 'Bug'");
    // The path of the repository alone is left, for the Runner to fill.
    expect(job.prompt.match(/\{\{\w+\}\}/g)).toEqual(['{{repoPath}}']);
  });

  test('Given a project never triaged, when its triage prompt is built, then it reads the last 24 hours, up to now', async () => {
    const { job } = await readyPlan(triageRun());

    expect(job.prompt).toMatch(
      /in the window from \d{4}-\d\d-\d\d \d\d:\d\d UTC to now \(24 hours\), as the Instructions below say\./,
    );
  });

  test('Given a resolver on a project with no Documentation connector, when its prompt is built, then it is told it has none', async () => {
    const run = resolverRun(projectOf('checkout', { documentation: null }));

    const { job } = await plannerOver()
      .prepare(run)
      .then((preparation) => (preparation.ok ? preparation.plan : raise(preparation.reason)));

    expect(job.prompt).toContain(NO_GUIDE.documentation);
    expect(job.prompt).not.toContain('The documentation is on Confluence');
  });

  test("Given a planner turn, when its prompt is built, then each repository's line names its ADRs' index and its domain model, and the guide is the documentation's", async () => {
    const renderer = new RecordingRenderer();
    const { job } = await readyPlan(plannerRun(), renderer);

    expect(job.prompt).toContain(
      `- \`checkout\` at \`{{repositoryPath1}}\` (code host repository acme/checkout, ticket project ACME, ADRs' index ${ADRS}, domain model ${DOMAIN})`,
    );
    expect(renderer.inputs.at(-1)?.variables).not.toHaveProperty('adrLocation');
    expect(renderer.inputs.at(-1)?.variables.documentationGuide).toContain(
      'The documentation is on Confluence',
    );
    expect(job.prompt).toContain("the child pages of the repository's ADRs' index, listed in it");
  });

  test('Given a resolver on a project whose Documentation names both pages, or none, when its prompt is built, then it is told where its ADRs and its domain model are, or that it names none', async () => {
    const { job } = await readyPlan(resolverRun());
    const run = resolverRun(projectOf('checkout', { documentation: documentationOf() }));

    const bare = await plannerOver()
      .prepare(run)
      .then((preparation) => (preparation.ok ? preparation.plan : raise(preparation.reason)));

    expect(job.prompt).toContain(
      `The ADRs of this repository are the child pages of ${ADRS}, listed in it; its domain model is ${DOMAIN}. Read the documentation when`,
    );
    expect(bare.job.prompt).toContain('This repository names no ADRs nor domain model.');
  });

  test('Given a publisher run on the repository Publish stored, when its plan is built, then it writes that repository’s Documentation', async () => {
    const { job } = await readyPlan(publisherOn('project-payments'));

    expect(granted(job)).toContain('Atlassian:createConfluencePage');
    expect(job.prompt).toContain('The documentation is on Confluence');
  });

  test('Given a publisher run on a plan with no repository stored, when its plan is built, then it applies no rule of its own: no Documentation, though one of its repositories has one', async () => {
    const { job } = await readyPlan(publisherOn(null));

    expect(granted(job)).not.toContain('Atlassian:createConfluencePage');
    expect(granted(job)).toContain('Atlassian:createJiraIssue');
    expect(job.prompt).toContain(NO_GUIDE.documentation);
  });

  test('Given a publisher run on the repository stored, which has no Documentation, when its plan is built, then it gets no tool of the documentation: the other repositories’ Documentation is left out', async () => {
    const { job } = await readyPlan(publisherOn('p-checkout'));

    expect(granted(job)).not.toContain('Atlassian:createConfluencePage');
    expect(granted(job)).not.toContain('Atlassian:executeWrite');
    expect(granted(job)).toContain('Atlassian:createJiraIssue');
    expect(job.prompt).toContain(NO_GUIDE.documentation);
  });
});

describe('RunPlannerService.prepare: a policy its harness cannot guarantee', () => {
  test('Given a harness with no sandbox, when a resolver session is prepared, then it waits with what the harness cannot guarantee, and a triage session on it starts', async () => {
    const noSandbox = new LiveDescriptor({
      files: ['read', 'edit_worktrees'],
      shell: ['none'],
      git: ['none', 'history', 'own_branches'],
    });
    const planner = plannerOver(undefined, undefined, undefined, noSandbox);

    expect(await planner.prepare(resolverRun())).toStrictEqual({
      ok: false,
      reason:
        'The harness claude cannot guarantee that the Resolver runs its commands in a sandbox: choose another harness on Settings › Harness',
      code: 'other',
      cancel: false,
    });
    expect((await planner.prepare(triageRun())).ok).toBe(true);
  });
});

describe('RunPlannerService.prepare: the agents are the code’s', () => {
  test('Given a resolver session, when its plan is built, then its timeout and its rules are the code’s, and it runs on the model of the selected harness', async () => {
    const { job } = await readyPlan(resolverRun());

    expect(job.timeoutMs).toBe(ACTOR_PROFILES.resolver.timeoutMinutes * 60_000);
    expect(job.model).toBe('claude-sonnet');
    expect(job.policy).toMatchObject(ACTOR_PROFILES.resolver.policy);
    expect(granted(job)).toContain('workflow:claim_ticket');
  });
});

// A planner turn on plan-1 that resumes its conversation, and the prompt that conversation started with.
const resumedTurn = (conversationPrompt: RunPrompt): PlannerTurn => ({
  id: 'plan-1',
  title: 'Checkout retries',
  epicKey: null,
  createEpic: false,
  harnessSessionId: 'session-1',
  conversationPrompt,
  repositories: [projectOf('checkout'), projectOf('payments')],
  messages: [{ id: 'message-2', role: 'user', content: 'And on a 503', runId: null }],
});

// Where a line first appears in a prompt, the test failing when it does not.
const indexIn = (prompt: string, line: string): number => {
  expect(prompt).toContain(line);
  return prompt.indexOf(line);
};

describe('RunPlannerService.prepare: a session runs its actor’s Default prompt, its Core instructions then its Default instructions', () => {
  test("Given a resolver whose member's Policy gives a command secret, when its run is prepared, then its job is the core, `## Instructions`, the Default instructions, then the Policy note, rendered, and its plan records no Custom prompt", async () => {
    memberPolicy = {
      tools: [],
      grants: {
        commands: [],
        destinations: [],
        secrets: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
      },
    };

    const plan = await readyPlan(resolverRun());
    const prompt = plan.job.prompt;

    expect(prompt.startsWith('You run unattended and nobody can answer your questions.')).toBe(
      true,
    );
    const core = indexIn(prompt, '## Before you terminate');
    const heading = indexIn(prompt, '\n\n## Instructions\n\n');
    const instructions = indexIn(prompt, 'You are an autonomous AI Software Engineer.');
    const policyNote = indexIn(prompt, '`$GCP_TOKEN` is set in your environment');
    expect([core < heading, heading < instructions, instructions < policyNote]).toEqual([
      true,
      true,
      true,
    ]);
    expect(prompt.split('## Instructions')).toHaveLength(2);
    expect(prompt).not.toMatch(/\{\{\s*(repoName|harnessRulesFiles|ciConfigFiles)\s*\}\}/);
    expect({ prompt: plan.prompt, planConversation: plan.planConversation }).toEqual({
      prompt: defaultPromptOf('resolver'),
      planConversation: null,
    });
  });

  test('Given a triage run, when it is prepared, then its job opens on its core and holds its Default instructions after the heading, and its plan records no Custom prompt', async () => {
    const plan = await readyPlan(triageRun());

    expect(plan.job.prompt.startsWith('You triage the checkout repository.')).toBe(true);
    expect(indexIn(plan.job.prompt, '\n\n## Instructions\n\n')).toBeLessThan(
      indexIn(plan.job.prompt, 'You are an automated Triage Engineer for the checkout repository.'),
    );
    expect(plan.prompt).toEqual(defaultPromptOf('triage'));
  });

  test('Given a publisher run on the prompts of the code, when it is prepared, then its job opens on its core and holds its Default instructions after the heading, and its plan records no Custom prompt', async () => {
    const preparation = await plannerOver(new PromptRendererUtils(), CONNECTED, {}).prepare(
      publisherRun(),
    );
    const plan = preparation.ok ? preparation.plan : raise(preparation.reason);

    expect(plan.job.prompt.startsWith('You publish the plan "Checkout retries".')).toBe(true);
    expect(indexIn(plan.job.prompt, '\n\n## Instructions\n\n')).toBeLessThan(
      indexIn(plan.job.prompt, 'You are the Publisher of the plan "Checkout retries".'),
    );
    expect(plan.prompt).toEqual(defaultPromptOf('publisher'));
  });

  test('Given a plan’s first turn, when it is prepared, then it opens on the planner’s core, its Default instructions follow the heading, then the human’s message, and the conversation starts with no Custom prompt', async () => {
    const plan = await readyPlan(plannerRun());
    const prompt = plan.job.prompt;

    expect(prompt.startsWith('You work with a human on the plan "Checkout retries".')).toBe(true);
    const heading = indexIn(prompt, '\n\n## Instructions\n\n');
    const instructions = indexIn(prompt, 'You are the Planner of the plan "Checkout retries".');
    const message = indexIn(prompt, '## The human says');
    expect([heading < instructions, instructions < message]).toEqual([true, true]);
    expect({ prompt: plan.prompt, planConversation: plan.planConversation }).toEqual({
      prompt: defaultPromptOf('planner'),
      planConversation: { planId: 'plan-1', starts: true },
    });
  });

  test.each([
    ['started on a version', versionPromptOf('planner', 'planner-v1')],
    ['started with the Default prompt', defaultPromptOf('planner')],
    ['that recorded nothing, started before T7', NO_PROMPT_RECORDED],
  ])(
    'Given a turn that resumes a conversation %s, when it is prepared, then its plan records what the conversation started with, and starts none',
    async (_, startedWith) => {
      plannerTurnNow = () => resumedTurn(startedWith);

      const plan = await readyPlan(plannerRun());

      expect(plan.job.prompt).toBe('And on a 503');
      expect({ prompt: plan.prompt, planConversation: plan.planConversation }).toEqual({
        prompt: startedWith,
        planConversation: { planId: 'plan-1', starts: false },
      });
    },
  );
});

describe('RunPlannerService.prepare: a session runs its owner’s active version, read at the preparation that starts it', () => {
  test('Given v2 of a Resolver prompt active when the run is queued, and v3 activated before it starts, when it is prepared, then it runs v3 in place of the Default instructions and records v3', async () => {
    activeVersions = { resolver: { versionId: 'resolver-v2', text: 'Resolve as v2 says.' } };
    const planner = plannerOver(new PromptRendererUtils(), AWAY);
    const waiting = await planner.prepare(resolverRun());
    activeVersions = { resolver: { versionId: 'resolver-v3', text: 'Resolve as v3 says.' } };

    const plan = await readyPlan(resolverRun());

    expect(waiting.ok).toBe(false);
    expect(plan.prompt).toEqual(versionPromptOf('resolver', 'resolver-v3'));
    const prompt = plan.job.prompt;
    expect(indexIn(prompt, '## Before you terminate')).toBeLessThan(
      indexIn(prompt, '\n\n## Instructions\n\nResolve as v3 says.'),
    );
    expect(prompt).not.toContain('Resolve as v2 says.');
    expect(prompt).not.toContain('You are an autonomous AI Software Engineer.');
    expect(activeVersionAskedFor.at(-1)).toEqual({ owner: OWNER, actorType: 'resolver' });
  });

  test('Given a version active, then back to the default, when the next run is prepared, then it records no version and both revisions', async () => {
    activeVersions = { triage: { versionId: 'triage-v1', text: 'Triage my way.' } };
    const onVersion = await readyPlan(triageRun());
    activeVersions = {};

    const back = await readyPlan(triageRun());

    expect([onVersion.prompt, back.prompt]).toEqual([
      versionPromptOf('triage', 'triage-v1'),
      defaultPromptOf('triage'),
    ]);
    expect(back.job.prompt).toContain('You are an automated Triage Engineer');
  });

  test('Given a Publisher version active, when a publisher run is prepared, then it records the version: every actor runs its member’s active version', async () => {
    activeVersions = { publisher: { versionId: 'publisher-v1', text: 'Publish tersely.' } };

    const preparation = await plannerOver(new PromptRendererUtils(), CONNECTED, {}).prepare(
      publisherRun(),
    );
    const plan = preparation.ok ? preparation.plan : raise(preparation.reason);

    expect(plan.prompt).toEqual(versionPromptOf('publisher', 'publisher-v1'));
    expect(plan.job.prompt).toContain('\n\n## Instructions\n\nPublish tersely.');
  });

  test('Given a plan’s first turn on v1 of a Planner prompt, when it is prepared, then the conversation starts on v1; its next turn, resumed after v2 was activated, records v1 and sends only the new message', async () => {
    activeVersions = { planner: { versionId: 'planner-v1', text: 'Plan as v1 says.' } };
    const first = await readyPlan(plannerRun());
    activeVersions = { planner: { versionId: 'planner-v2', text: 'Plan as v2 says.' } };
    plannerTurnNow = () => resumedTurn(first.prompt);

    const next = await readyPlan(plannerRun());

    expect(first.planConversation).toEqual({ planId: 'plan-1', starts: true });
    expect(first.job.prompt).toContain('\n\n## Instructions\n\nPlan as v1 says.');
    expect({
      prompt: next.prompt,
      conversation: next.planConversation,
      text: next.job.prompt,
    }).toEqual({
      prompt: versionPromptOf('planner', 'planner-v1'),
      conversation: { planId: 'plan-1', starts: false },
      text: 'And on a 503',
    });
  });

  test('Given a plan reassigned — its conversation cleared — while v1 was recorded, when the new owner’s turn is prepared, then a conversation starts on the new owner’s active version', async () => {
    activeVersions = { planner: { versionId: 'planner-of-marco', text: 'Plan as Marco does.' } };
    plannerTurnNow = () => ({
      id: 'plan-1',
      title: 'Checkout retries',
      epicKey: null,
      createEpic: false,
      harnessSessionId: null,
      conversationPrompt: versionPromptOf('planner', 'planner-v1'),
      repositories: [projectOf('checkout'), projectOf('payments')],
      messages: [{ id: 'message-3', role: 'user', content: 'Go on', runId: null }],
    });

    const plan = await readyPlan(plannerRun());

    expect(plan.prompt).toEqual(versionPromptOf('planner', 'planner-of-marco'));
    expect(plan.planConversation).toEqual({ planId: 'plan-1', starts: true });
  });
});
