import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { actorKeys } from './keys/actors';
import { builderKeys } from './keys/builder';
import { connectorKeys } from './keys/connectors';
import { deliveryKeys } from './keys/delivery';
import { harnessKeys } from './keys/harness';
import { membersKeys, peopleKeys } from './keys/members';
import { organizationSettingsKeys } from './keys/organization-settings';
import { overviewKeys } from './keys/overview';
import { permissionRequestsKeys } from './keys/permission-requests';
import { planKeys } from './keys/plans';
import { policiesKeys } from './keys/policies';
import { promptBlocksKeys, promptsKeys } from './keys/prompts';
import { runnerKeys } from './keys/runner';
import { runKeys } from './keys/runs';
import { triageKeys } from './keys/triage';
import { workspaceKeys } from './keys/workspace';

// What a write of the dashboard changed, named once (D197): a write states its effects, never the
// keys of another feature, and this table says which reads each one makes the dashboard read again.
export type WriteEffect =
  // A session queued, started or ended: the sessions, the slots and the alerts.
  | 'session'
  // A ticket's state, its Builder ticket or its planned ticket.
  | 'ticket'
  // A plan, its title or its tickets: the plans and the tickets of the projects.
  | 'plan'
  // A plan's drafts (its ADRs and domain terms): the plan alone.
  | 'planDrafts'
  // The projects: their list, what the Builder reads of them, the agents and the alerts.
  | 'project'
  // A connector or its credential: whatever reads through it.
  | 'connector'
  // The harness the agents run on, its model, its configuration or its API key.
  | 'harness'
  // The harness read again: its check or its usage asked of the Runner, nothing else changed.
  | 'harnessRead'
  // An item of the to-do list: Work, the slots, the alerts and a project's count.
  | 'humanAction'
  // The organization's people: the members, the teams, the invitations, and who is asking.
  | 'people'
  // The member's Runner paired or revoked: it, its worktrees, the sessions and the alerts.
  | 'runner'
  // The worktrees of the member's Runner.
  | 'worktrees'
  // The triages.
  | 'triage'
  // The member's settings: where the projects come from, and the alerts it raises.
  | 'settings'
  // The listing of the member's folder asked of their Runner.
  | 'scan'
  // The Custom prompts and their versions.
  | 'prompts'
  // The blocks of the prompts.
  | 'blocks'
  // The Policies and what they refused.
  | 'policies'
  // A Permission request answered: the requests, and the Policies a rule added changes.
  | 'permissionRequests'
  // The organization's settings.
  | 'organization';

// The key prefixes each effect reads again, prefix over precision: read when a write runs, never at
// a module's load, since a key is in the tenant shown (D174).
const EFFECT_READS: Record<WriteEffect, () => readonly QueryKey[]> = {
  session: () => [runKeys.all, actorKeys.all, overviewKeys.all],
  ticket: () => [deliveryKeys.all, builderKeys.all, planKeys.all, actorKeys.all, overviewKeys.all],
  plan: () => [planKeys.all, builderKeys.projectTicketViews],
  planDrafts: () => [planKeys.all],
  project: () => [
    workspaceKeys.all,
    builderKeys.projectTicketViews,
    actorKeys.all,
    overviewKeys.all,
  ],
  connector: () => [
    connectorKeys.all,
    workspaceKeys.all,
    builderKeys.projectTicketViews,
    actorKeys.all,
    overviewKeys.all,
  ],
  harness: () => [harnessKeys.all, actorKeys.all, connectorKeys.all, overviewKeys.all],
  harnessRead: () => [harnessKeys.all],
  humanAction: () => [deliveryKeys.all, actorKeys.all, overviewKeys.all, workspaceKeys.all],
  people: () => [peopleKeys.all, membersKeys.me],
  runner: () => [runnerKeys.all, runnerKeys.worktrees, runKeys.all, overviewKeys.all],
  worktrees: () => [runnerKeys.worktrees],
  triage: () => [triageKeys.all],
  settings: () => [workspaceKeys.all, overviewKeys.all],
  scan: () => [workspaceKeys.scan],
  prompts: () => [promptsKeys.all],
  blocks: () => [promptBlocksKeys.all],
  policies: () => [policiesKeys.view, policiesKeys.refusals],
  permissionRequests: () => [permissionRequestsKeys.all, policiesKeys.all],
  organization: () => [organizationSettingsKeys.all],
};

// The prefixes a list of effects reads again, each once.
export const readsOf = (effects: readonly WriteEffect[]): readonly QueryKey[] => {
  const reads = new Map<string, QueryKey>();
  effects
    .flatMap((effect) => EFFECT_READS[effect]())
    .forEach((queryKey) => reads.set(hashKey(queryKey), queryKey));
  return Array.from(reads.values());
};

// No read ended: what an answer that landed on its own applies (useScan).
const NOTHING_ENDED: ReadonlySet<string> = new Set();

// The effects applied: every read under their prefixes invalidated — the mounted ones read again —
// but those the write ended, by their hash. Answered once every read again has answered.
export const applyEffects = async (
  client: QueryClient,
  effects: readonly WriteEffect[],
  endedHashes: ReadonlySet<string> = NOTHING_ENDED,
): Promise<void> => {
  await Promise.all(
    readsOf(effects).map((queryKey) =>
      client.invalidateQueries({
        queryKey,
        predicate: (query) => !endedHashes.has(query.queryHash),
      }),
    ),
  );
};
