import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ExampleBlock, ExampleDefault } from './prompts.interface';

// The refusals of a prompt, a version, a revision and a block, as the API names them.
export const PROMPT_NOT_FOUND = 'PROMPT_NOT_FOUND';
export const VERSION_NOT_FOUND = 'VERSION_NOT_FOUND';
export const PROMPT_REVISION_NOT_FOUND = 'PROMPT_REVISION_NOT_FOUND';
export const PROMPT_BLOCK_NOT_FOUND = 'PROMPT_BLOCK_NOT_FOUND';

// The actors, in the library's order: the triage's, the resolver's, the planner's, the publisher's.
export const LIBRARY_ORDER: readonly ActorType[] = ['triage', 'resolver', 'planner', 'publisher'];

// The example's Default prompts (apps/api/prompts/<actor>/ in the API): a few words each, never the
// API's own texts, which are its product.
export const EXAMPLE_DEFAULTS: Record<ActorType, ExampleDefault> = {
  triage: {
    core: 'You triage the errors of {{project}}: one bug per error, claimed before it is filed.',
    instructions: 'Read the logs of the last {{windowHours}} hours. File a bug for each new error.',
    placeholders: ['project', 'windowHours'],
  },
  resolver: {
    core: 'You resolve the tickets of {{project}}, each on its own branch.',
    instructions: 'Read {{ticketKey}}, change the code, run the tests, open a pull request.',
    placeholders: ['project', 'ticketKey', 'branch'],
  },
  planner: {
    core: 'You plan the work of {{plan}} with the person who asks.',
    instructions: 'Ask what is unclear, then write the tickets, the ADRs and the terms.',
    placeholders: ['plan', 'repositories'],
  },
  publisher: {
    core: 'You publish {{plan}} on its tracker and its documentation.',
    instructions: 'Create the epic, then each ticket, then each ADR page.',
    placeholders: ['plan'],
  },
};

// When the example's Default prompts were first seen.
export const DEFAULTS_SEEN_DAYS_AGO = 30;

// The example person's Custom prompt in Acme, its one version the resolver's active one.
export const EXAMPLE_PROMPT = {
  id: 'prompt-careful-resolver',
  actorType: 'resolver',
  versionId: 'prompt-version-careful-1',
  name: 'Careful resolver',
  text: 'Read {{ticketKey}} twice. Write the test first, then the change. Keep the pull request small.',
  description: 'First version',
  daysAgo: 3,
} as const;

// The platform's built-in blocks (read-only here), and the example person's custom one in Acme.
export const BUILTIN_BLOCKS: readonly ExampleBlock[] = [
  {
    id: 'block-builtin-tests',
    name: 'Tests first',
    description: 'Write the failing test before the change.',
    actors: ['resolver'],
    text: 'Write a failing test that shows the defect, then make it pass.',
  },
  {
    id: 'block-builtin-small-prs',
    name: 'Small pull requests',
    description: 'One concern per pull request.',
    actors: ['resolver', 'planner'],
    text: 'Keep each pull request to one concern, under 400 changed lines.',
  },
];

export const ACME_BLOCK: ExampleBlock = {
  id: 'block-acme-style',
  name: 'Acme style',
  description: "Acme's conventions for its code.",
  actors: ['resolver'],
  text: 'Follow the conventions of CONTRIBUTING.md; name branches after the ticket.',
};

// The name of a block's copy, after the block's.
export const COPY_SUFFIX = ' (copy)';
