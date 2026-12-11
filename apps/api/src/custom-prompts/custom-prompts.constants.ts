import {
  CHECKOUT_PLACEHOLDERS,
  PLAN_REPOSITORY_PLACEHOLDER,
} from '@tillerly/runner/protocol/projects/projects.constants';
import type { ActorType } from '../actors/actors.types';
import type { ConnectorRole } from '../connectors/integrations/integrations.types';
import type { PromptPart } from './custom-prompts.types';

// The longest text of a Custom prompt — a draft or a version —, in characters (prompt_drafts_text_length
// and prompt_versions_text_length hold it in the database).
export const CUSTOM_PROMPT_MAX_LENGTH = 100_000;

// The longest name of a Custom prompt, and description of a version, in characters.
export const CUSTOM_PROMPT_NAME_MAX_LENGTH = 100;
export const PROMPT_VERSION_DESCRIPTION_MAX_LENGTH = 500;

// What the triggers of the migration prompt_versions raise (documents/persistence.md): an archived
// prompt's version activated; a prompt holding the active version archived.
export const PROMPT_ARCHIVED = 'PROMPT_ARCHIVED';
export const PROMPT_IS_ACTIVE = 'PROMPT_IS_ACTIVE';

// The refusals the dashboard tells apart by their code (custom-prompts.errors.ts; D177: the dashboard
// imports no error class): a draft changed since it was read, and a version naming a placeholder its
// actor's sessions never fill.
export const DRAFT_CHANGED = 'DRAFT_CHANGED';
export const UNKNOWN_PLACEHOLDERS = 'UNKNOWN_PLACEHOLDERS';

// A {{placeholder}} of a prompt, its name captured: the pattern PromptRendererUtils fills and reads
// placeholders with, and the Prompt Studio marks them with, so that what is shown, checked and
// filled never disagree. A source, for each reader to build its own RegExp: a global one keeps state.
export const PROMPT_PLACEHOLDER_PATTERN = String.raw`\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}`;

// The heading between the Core instructions and the instructions in every Effective prompt
// (EffectivePromptUtils.compose).
export const INSTRUCTIONS_HEADING = '## Instructions';

// The file of each part of an actor's Default prompt, in its folder apps/api/prompts/<actor>/.
export const PROMPT_PART_FILES: Record<PromptPart, string> = {
  core: 'core.md',
  instructions: 'instructions.md',
};

// The words of the harness, filled in every session's prompt first (SessionReadinessService).
const HARNESS_PLACEHOLDERS: readonly string[] = ['harnessRulesFiles'];

// The variable of a prompt that holds the guide of each role (in its provider's prompts/): the
// prompts speak of the ticket tracker, the documentation and the logs, and the guide says which one
// and how. A session fills them (runs/planning, PromptTemplatesService); here, beside the other
// placeholders, so that the contracts reach no planning of a session (D177).
export const GUIDE_VARIABLES: Record<ConnectorRole, string> = {
  tickets: 'ticketsGuide',
  documentation: 'documentationGuide',
  logs: 'logsGuide',
};

// The guide of each role (GUIDE_VARIABLES), filled in every session's prompt.
const GUIDE_PLACEHOLDERS: readonly string[] = Object.values(GUIDE_VARIABLES);

// What a triage or a resolver session fills, as ProjectSessionTargetService does.
const PROJECT_SESSION_PLACEHOLDERS: readonly string[] = [
  'ticketProjectKey',
  'ticketLabel',
  'baseBranch',
  'newTicketFields',
  'ticketTitleFormat',
  'repoName',
  'codeHostRepo',
  'codeHostName',
  'pullRequestCreateUrl',
  'resolverNumber',
  'resolverCount',
  'triageWindow',
  'ticketSelection',
  'ticketKeyExample',
  'ciConfigFiles',
  'documentationPages',
];

// What a planner's turn fills, as PlannerSessionTargetService does; its repositories' paths are
// CUSTOM_PROMPT_PLACEHOLDER_PATTERNS'.
const PLANNER_SESSION_PLACEHOLDERS: readonly string[] = [
  'planTitle',
  'repositories',
  'ticketSummaryFormat',
  'epic',
];

// What a publisher session fills, as PublisherSessionTargetService does.
const PUBLISHER_SESSION_PLACEHOLDERS: readonly string[] = ['planTitle'];

// The placeholders each actor's sessions fill: what a Custom prompt may name (UnknownPlaceholders),
// and what the editor shows. Both parts of every Default prompt name only their actor's
// (custom-prompt-placeholders spec).
export const CUSTOM_PROMPT_PLACEHOLDERS: Record<ActorType, readonly string[]> = {
  triage: [
    PROJECT_SESSION_PLACEHOLDERS,
    GUIDE_PLACEHOLDERS,
    HARNESS_PLACEHOLDERS,
    CHECKOUT_PLACEHOLDERS.repository,
  ].flat(),
  resolver: [
    PROJECT_SESSION_PLACEHOLDERS,
    GUIDE_PLACEHOLDERS,
    HARNESS_PLACEHOLDERS,
    CHECKOUT_PLACEHOLDERS.worktrees,
  ].flat(),
  planner: [PLANNER_SESSION_PLACEHOLDERS, GUIDE_PLACEHOLDERS, HARNESS_PLACEHOLDERS].flat(),
  publisher: [PUBLISHER_SESSION_PLACEHOLDERS, GUIDE_PLACEHOLDERS, HARNESS_PLACEHOLDERS].flat(),
};

// The placeholders an actor's sessions fill by a pattern rather than by name: a plan's repositories
// by their position, repositoryPath1, repositoryPath2, … (CheckoutPlaceholdersUtils).
export const CUSTOM_PROMPT_PLACEHOLDER_PATTERNS: Record<ActorType, readonly RegExp[]> = {
  triage: [],
  resolver: [],
  planner: [new RegExp(`^${PLAN_REPOSITORY_PLACEHOLDER}\\d+$`)],
  publisher: [],
};
