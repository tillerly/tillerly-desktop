import {
  BUILDER_PAGE,
  BUILDER_START_PAGE,
  BUILDER_START_TICKET_PAGE,
  BUILDER_TICKET_PAGE,
} from '@/features/builder';
import { CONNECTOR_PAGE, CONNECTORS_PAGE } from '@/features/connectors';
import { WORK_ACTION_PAGE, WORK_PAGE } from '@/features/delivery';
import { HARNESS_PAGE } from '@/features/harness';
import { JOIN_PAGE } from '@/features/invitations';
import { ORGANIZATION_SETTINGS_PAGE } from '@/features/organization-settings';
import { OUTCOMES_PAGE } from '@/features/outcomes';
import { PASSWORD_PAGE } from '@/features/passwords';
import { PASSWORD_RESET_PAGE } from '@/features/password-resets';
import { REGISTER_PAGE } from '@/features/registrations';
import { NEW_PLAN_PAGE, PLAN_PAGE, PLANS_PAGE } from '@/features/plans';
import { RUN_PAGE } from '@/features/runs';
import { RUNNER_PAGE } from '@/features/runner';
import { SIGN_IN_PAGE } from '@/features/sign-in';
import { TEAM_MEMBER_PAGE, TEAMS_PAGE } from '@/features/teams';
import { TRIAGE_PAGE, TRIAGE_RUN_PAGE } from '@/features/triage';
import { POLICIES_PAGE } from '@/features/policies';
import { PROMPT_PAGE, PROMPTS_ACTOR_PAGE, PROMPTS_PAGE } from '@/features/prompts';
import { PROJECT_PAGE, PROJECTS_PAGE } from '@/features/workspace';
import { WORKTREE_PAGE, WORKTREES_PAGE } from '@/features/worktrees';
import type { PageDescriptor } from '@/lib/pages/page';

// Every page of the dashboard, once, in the order the frame offers them: the router mounts each at
// its place, the sidebar offers the pages of the frame that have an entry (then Settings), and
// Settings links its sections in this order — the one the first start fills them in: the Runner
// before the harness, which is checked through it. Work is the home, then the Builder, the Plans and the Triage (D138, the redesign's
// sidebar), then Outcomes (D149), then Policies (D156), then Prompts (the member's Custom prompts).
// The control panel is an application of its own, under /admin (D178).
export const PAGES: readonly PageDescriptor[] = [
  SIGN_IN_PAGE,
  REGISTER_PAGE,
  PASSWORD_RESET_PAGE,
  JOIN_PAGE,
  PASSWORD_PAGE,
  WORK_PAGE,
  WORK_ACTION_PAGE,
  BUILDER_PAGE,
  BUILDER_START_PAGE,
  BUILDER_START_TICKET_PAGE,
  BUILDER_TICKET_PAGE,
  PLANS_PAGE,
  NEW_PLAN_PAGE,
  PLAN_PAGE,
  TRIAGE_PAGE,
  TRIAGE_RUN_PAGE,
  OUTCOMES_PAGE,
  POLICIES_PAGE,
  PROMPTS_PAGE,
  PROMPTS_ACTOR_PAGE,
  PROMPT_PAGE,
  RUN_PAGE,
  PROJECTS_PAGE,
  PROJECT_PAGE,
  CONNECTORS_PAGE,
  CONNECTOR_PAGE,
  RUNNER_PAGE,
  WORKTREES_PAGE,
  WORKTREE_PAGE,
  HARNESS_PAGE,
  TEAMS_PAGE,
  TEAM_MEMBER_PAGE,
  ORGANIZATION_SETTINGS_PAGE,
];
