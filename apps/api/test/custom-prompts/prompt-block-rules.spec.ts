import { describe, expect, test } from 'vitest';
import { WORKFLOW_TOOLS } from '../../src/actors/actor-definitions.constants';
import { UnknownPlaceholders } from '../../src/custom-prompts/custom-prompts.errors';
import { PROMPT_BLOCK_NAME_MAX_LENGTH } from '../../src/custom-prompts/prompt-blocks/prompt-blocks.constants';
import {
  BlockRestatesTheCore,
  BuiltinBlockReadOnly,
  PromptBlockNotFound,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.errors';
import {
  blockActorsSchema,
  blockTextSchema,
  createPromptBlockBodySchema,
  promptBlocksQuerySchema,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.validators';
import { builtinBlockIdSchema } from '../../src/custom-prompts/prompt-blocks/platform-prompt-blocks.validators';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { PromptBlockRulesUtils } from '../../src/custom-prompts/utils/prompt-block-rules.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';

// The rules of a block of the library: placeholders within what its actors' sessions fill
// between them, no tool of the workflow MCP server its actors are given, and a copy's name.
//
// `PromptBlockRulesUtils`: placeholders within the union of the actors, a pattern's too, refused
// naming them and the actors; every workflow tool of every actor refused, a word of its own —
// `get_plan` is not named by `get_plan_for_publish` —, another actor's tool passing; the
// placeholders refused first; read-only or not found; a copy's name cut to fit; the contract's
// bounds: actors once, 80 characters, 100,000, blanks, the id's shape, the query's defaults.

const rules = new PromptBlockRulesUtils(new CustomPromptRulesUtils(new PromptRendererUtils()));

describe('PromptBlockRulesUtils', () => {
  test('Given a block for the resolver naming placeholders its sessions fill, when it is checked, then nothing refuses it', () => {
    expect(
      rules.refusalOf({
        actors: ['resolver'],
        text: 'Read {{harnessRulesFiles}} in {{repoName}}.',
      }),
    ).toBeNull();
  });

  test('Given a block for the triage and the planner, when it names a placeholder only the planner fills, then it passes: the union of its actors is what it may name', () => {
    expect(
      rules.refusalOf({ actors: ['triage', 'planner'], text: 'The plan {{planTitle}}.' }),
    ).toBeNull();
  });

  test('Given a block for the planner, when it names a repository by its position, then the pattern of the planner fills it', () => {
    expect(rules.refusalOf({ actors: ['planner'], text: 'In {{repositoryPath2}}.' })).toBeNull();
  });

  test('Given a block for the triage and the publisher, when it names placeholders none of them fills, then it is refused UnknownPlaceholders naming them and both actors', () => {
    const refusal = rules.refusalOf({
      actors: ['triage', 'publisher'],
      text: 'In {{worktreesDir}} for {{nowhere}}, plan {{planTitle}}.',
    });

    expect(refusal).toBeInstanceOf(UnknownPlaceholders);
    expect(refusal?.code).toBe('UNKNOWN_PLACEHOLDERS');
    expect((refusal as UnknownPlaceholders).placeholders).toEqual(['worktreesDir', 'nowhere']);
    expect(refusal?.message).toBe(
      'These placeholders are not filled for the Triage or the Publisher: {{worktreesDir}}, {{nowhere}}',
    );
  });

  test('Given a block for the resolver, when it names claim_ticket, then it is refused BlockRestatesTheCore naming the tool', () => {
    const refusal = rules.refusalOf({
      actors: ['resolver'],
      text: 'First call `claim_ticket`, then claim_ticket again.',
    });

    expect(refusal).toBeInstanceOf(BlockRestatesTheCore);
    expect(refusal?.code).toBe('BLOCK_RESTATES_THE_CORE');
    expect((refusal as BlockRestatesTheCore).tools).toEqual(['claim_ticket']);
  });

  test('Given a block for the publisher, when it names get_plan_for_publish, then only that tool is named: get_plan is a word of its own, and the planner’s', () => {
    expect(
      rules.toolsNamedIn({ actors: ['publisher', 'planner'], text: 'Call get_plan_for_publish.' }),
    ).toEqual(['get_plan_for_publish']);
  });

  test('Given a block for the triage, when it names a tool only the resolver is given, then nothing refuses it: the rule reads its own actors’ tools', () => {
    expect(rules.refusalOf({ actors: ['triage'], text: 'Never call claim_ticket.' })).toBeNull();
  });

  test('Given a block for every actor, when each of their workflow tools is named in turn, then each is refused', () => {
    const actors = ['triage', 'resolver', 'planner', 'publisher'] as const;
    const tools = actors.flatMap((actorType) => WORKFLOW_TOOLS[actorType]);

    tools.forEach((tool) => {
      expect(rules.refusalOf({ actors, text: `Use ${tool} here.` })).toBeInstanceOf(
        BlockRestatesTheCore,
      );
    });
  });

  test('Given a block naming an unknown placeholder and a tool, when it is checked, then the placeholder is refused first', () => {
    expect(
      rules.refusalOf({ actors: ['resolver'], text: '{{nowhere}} and claim_ticket' }),
    ).toBeInstanceOf(UnknownPlaceholders);
  });

  test('Given a change that matched none of the member’s blocks, when its id is a built-in block’s, then it is read-only; else it is not found', () => {
    expect(rules.whyNotChanged('testing', true)).toBeInstanceOf(BuiltinBlockReadOnly);
    expect(rules.whyNotChanged('cm-other', false)).toBeInstanceOf(PromptBlockNotFound);
  });

  test('Given a name, when its copy is named, then it ends with " (copy)", cut so that the whole fits in a name', () => {
    expect(rules.copyNameOf('Testing')).toBe('Testing (copy)');
    const long = rules.copyNameOf('x'.repeat(PROMPT_BLOCK_NAME_MAX_LENGTH));
    expect(long).toHaveLength(PROMPT_BLOCK_NAME_MAX_LENGTH);
    expect(long.endsWith(' (copy)')).toBe(true);
  });
});

describe('The contract of the blocks', () => {
  test('Given actors named twice, when the body is read, then each is kept once; none is refused', () => {
    expect(blockActorsSchema.parse(['resolver', 'triage', 'resolver'])).toEqual([
      'resolver',
      'triage',
    ]);
    expect(blockActorsSchema.safeParse([]).success).toBe(false);
    expect(blockActorsSchema.safeParse(['reviewer']).success).toBe(false);
  });

  test('Given a name of 80 characters and one of 81, when a block is created, then the first is taken and the second refused; a blank name too', () => {
    const body = (name: string) => ({ name, actors: ['resolver'], text: 'Test it.' });

    expect(createPromptBlockBodySchema.safeParse(body('n'.repeat(80))).success).toBe(true);
    expect(createPromptBlockBodySchema.safeParse(body('n'.repeat(81))).success).toBe(false);
    expect(createPromptBlockBodySchema.safeParse(body('   ')).success).toBe(false);
  });

  test('Given a text of 100,000 characters, one longer and one of blanks, when a block is read, then only the first is taken', () => {
    expect(blockTextSchema.safeParse('t'.repeat(100_000)).success).toBe(true);
    expect(blockTextSchema.safeParse('t'.repeat(100_001)).success).toBe(false);
    expect(blockTextSchema.safeParse(' \n ').success).toBe(false);
  });

  test('Given ids of built-in blocks, when they are read, then lowercase words joined by single hyphens are taken, and nothing else', () => {
    expect(builtinBlockIdSchema.safeParse('role-and-objective').success).toBe(true);
    expect(builtinBlockIdSchema.safeParse('testing2').success).toBe(true);
    ['Testing', 'role--objective', '-testing', 'testing-', 'role_objective', ''].forEach((id) => {
      expect(builtinBlockIdSchema.safeParse(id).success, id).toBe(false);
    });
  });

  test('Given no query, when the library is asked for, then no actor and an empty search are read', () => {
    expect(promptBlocksQuerySchema.parse({})).toEqual({ q: '' });
    expect(promptBlocksQuerySchema.parse({ actor: 'resolver', q: ' test ' })).toEqual({
      actor: 'resolver',
      q: 'test',
    });
    expect(promptBlocksQuerySchema.safeParse({ actor: 'reviewer' }).success).toBe(false);
  });
});
