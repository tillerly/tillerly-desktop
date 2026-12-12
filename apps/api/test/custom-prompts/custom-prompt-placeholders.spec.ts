import { describe, expect, test } from 'vitest';
import type { ActorType } from '../../src/actors/actors.types';
import { actorTypeSchema } from '../../src/actors/actors.validators';
import { loadApiPaths } from '../../src/config/api-paths';
import { CUSTOM_PROMPT_MAX_LENGTH } from '../../src/custom-prompts/custom-prompts.constants';
import { UnknownPlaceholders } from '../../src/custom-prompts/custom-prompts.errors';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';

// The placeholders a Custom prompt may name, by `CustomPromptRulesUtils` over the real files of the
// Default prompts: both parts of each actor's Default prompt name only placeholders its sessions
// fill, together exactly those its single file named; each Default instructions within
// `CUSTOM_PROMPT_MAX_LENGTH`; the Planner's `repositoryPath<n>` and no other actor's; a text naming
// another actor's or a misspelt placeholder refused naming each once, in order; a shell variable
// refusing nothing; and why a draft's save matched nothing (`DRAFT_CHANGED` or `PROMPT_NOT_FOUND`)
// and the instant a draft's write takes, always after the read.

const renderer = new PromptRendererUtils();
const rules = new CustomPromptRulesUtils(renderer);
const defaults = new DefaultPromptsUtils(loadApiPaths(), new EffectivePromptUtils());

// The placeholders each actor's single prompt file named before it was split into its two parts
// together, the two parts name exactly these, so that no session loses a value it was given.
const PLACEHOLDERS_BEFORE_THE_SPLIT: Record<ActorType, readonly string[]> = {
  triage: [
    'logsGuide',
    'newTicketFields',
    'repoName',
    'repoPath',
    'ticketKeyExample',
    'ticketProjectKey',
    'ticketTitleFormat',
    'ticketsGuide',
    'triageWindow',
  ],
  resolver: [
    'baseBranch',
    'ciConfigFiles',
    'codeHostName',
    'codeHostRepo',
    'documentationGuide',
    'documentationPages',
    'harnessRulesFiles',
    'pullRequestCreateUrl',
    'repoName',
    'repoPath',
    'resolverCount',
    'resolverNumber',
    'ticketKeyExample',
    'ticketSelection',
    'ticketsGuide',
    'worktreesDir',
  ],
  planner: [
    'documentationGuide',
    'epic',
    'harnessRulesFiles',
    'planTitle',
    'repositories',
    'ticketSummaryFormat',
    'ticketsGuide',
  ],
  publisher: ['documentationGuide', 'planTitle', 'ticketsGuide'],
};

// What a Custom prompt may name: the placeholders its actor's sessions fill. The list follows the
// Default prompts: a placeholder added to one of their parts and not to the list fails here.
describe('The placeholders of a Custom prompt, against the Default prompts', () => {
  test.each(actorTypeSchema.options)(
    'Given the core and the instructions of the %s, when their placeholders are checked, then its sessions fill every one',
    (actorType) => {
      [defaults.coreOf(actorType), defaults.instructionsOf(actorType)].forEach((part) => {
        expect(rules.unknownOf(actorType, part)).toEqual([]);
        expect(rules.refusalOf(actorType, part)).toBeNull();
      });
    },
  );

  test.each(actorTypeSchema.options)(
    'Given the two parts of the %s, when their placeholders are put together, then they are the ones its single file named',
    (actorType) => {
      const named = renderer
        .placeholdersOf(defaults.coreOf(actorType))
        .concat(renderer.placeholdersOf(defaults.instructionsOf(actorType)));

      expect(Array.from(new Set(named)).sort()).toEqual(PLACEHOLDERS_BEFORE_THE_SPLIT[actorType]);
    },
  );

  test.each(actorTypeSchema.options)(
    'Given the Default instructions of the %s, when their length is read, then a member may save them as they are',
    (actorType) => {
      expect(defaults.instructionsOf(actorType).trim().length).toBeLessThanOrEqual(
        CUSTOM_PROMPT_MAX_LENGTH,
      );
    },
  );

  test("Given a plan's repositories named by their position, when they are checked, then the Planner fills any of them, and no other actor does", () => {
    expect(
      rules.unknownOf('planner', '{{repositoryPath1}} {{repositoryPath2}} {{repositoryPath12}}'),
    ).toEqual([]);
    expect(rules.unknownOf('planner', '{{repositoryPath}} {{repositoryPathX}}')).toEqual([
      'repositoryPath',
      'repositoryPathX',
    ]);
    expect(rules.unknownOf('triage', '{{repositoryPath2}}')).toEqual(['repositoryPath2']);
  });

  test("Given a Triage prompt naming the resolver's worktrees and a misspelt name, when it is checked, then it is refused naming both, in the order they appear, each once", () => {
    const refusal = rules.refusalOf(
      'triage',
      'Triage {{repoNmae}} in {{ worktreesDir }}, then {{repoName}} and {{repoNmae}} again.',
    );

    expect(refusal).toBeInstanceOf(UnknownPlaceholders);
    expect(refusal?.placeholders).toEqual(['repoNmae', 'worktreesDir']);
    expect(refusal?.code).toBe('UNKNOWN_PLACEHOLDERS');
    expect(refusal?.message).toBe(
      'These placeholders are not filled for the Triage: {{repoNmae}}, {{worktreesDir}}',
    );
  });

  test('Given the Resolver and the Triage, when their checkouts are compared, then only the Resolver fills worktreesDir, and both repoPath', () => {
    expect(rules.unknownOf('resolver', '{{worktreesDir}} {{repoPath}}')).toEqual([]);
    expect(rules.unknownOf('triage', '{{worktreesDir}} {{repoPath}}')).toEqual(['worktreesDir']);
  });

  test('Given a text with no placeholder, or a shell-like ${variable}, when it is checked, then nothing refuses it', () => {
    expect(rules.refusalOf('resolver', 'Run ${npm_config_cache} as you see fit.')).toBeNull();
  });
});

describe('CustomPromptRulesUtils.whyDraftNotSaved', () => {
  test("Given a draft's save that matched nothing, when it is explained, then an open prompt of the member's changed since it was read, and any other is not found", () => {
    expect(rules.whyDraftNotSaved('p1', true)).toMatchObject({
      code: 'DRAFT_CHANGED',
      kind: 'conflict',
    });
    expect(rules.whyDraftNotSaved('p1', false)).toMatchObject({
      code: 'PROMPT_NOT_FOUND',
      kind: 'not_found',
    });
  });
});

describe('CustomPromptRulesUtils.draftInstantAfter', () => {
  const READ = '2026-11-26T10:00:00.000Z';

  test("Given a clock after the draft's read, when the instant of its write is chosen, then it is the clock's", () => {
    expect(rules.draftInstantAfter(READ, new Date('2026-11-26T10:00:05.123Z'))).toBe(
      '2026-11-26T10:00:05.123Z',
    );
  });

  test("Given a clock within the read's millisecond, or behind it, when the instant is chosen, then it is a millisecond after the read: never the instant a save from that read expects", () => {
    expect(rules.draftInstantAfter(READ, new Date(READ))).toBe('2026-11-26T10:00:00.001Z');
    expect(rules.draftInstantAfter(READ, new Date('2026-11-26T09:59:59.000Z'))).toBe(
      '2026-11-26T10:00:00.001Z',
    );
  });
});
