import { describe, expect, test } from 'vitest';
import { actorTypeSchema } from '../../src/actors/actors.validators';
import { loadApiPaths } from '../../src/config/api-paths';
import { INSTRUCTIONS_HEADING } from '../../src/custom-prompts/custom-prompts.constants';
import type { PromptRevisionRecord } from '../../src/custom-prompts/custom-prompts.interface';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';

// The Effective prompt and the Default prompts' revisions: `compose` puts the core, `##
// Instructions` and the instructions one blank line apart, the blank lines around the parts
// dropped, empty instructions still under the heading; each actor's Default prompt is its
// `core.md`, the heading once, then its `instructions.md`; `effectiveOf` answers the core and the
// Default instructions with both revisions when no version is active, and the version after the
// same core when one is; `revisionOf` is the sha256 of a text, and `revisions()` lists eight, each
// actor's core then instructions.

const effective = new EffectivePromptUtils();
const defaults = new DefaultPromptsUtils(loadApiPaths(), effective);

// The Effective prompt: the Core instructions, the fixed heading, then the instructions.
describe('EffectivePromptUtils.compose', () => {
  test('Given a core and instructions, when they are composed, then the core comes first, then the heading, then the instructions, each apart by one blank line', () => {
    expect(effective.compose({ core: 'Call get_state first.', instructions: 'Be thorough.' })).toBe(
      'Call get_state first.\n\n## Instructions\n\nBe thorough.\n',
    );
  });

  test('Given parts with blank lines around them, when they are composed, then the core loses its trailing ones and the instructions both, so the text ends with one line break', () => {
    expect(
      effective.compose({
        core: '  Call get_state first.\n\n\n',
        instructions: '\n\n  Be thorough.\n  Say why.\n\n',
      }),
    ).toBe('  Call get_state first.\n\n## Instructions\n\nBe thorough.\n  Say why.\n');
  });

  test('Given empty instructions, when they are composed, then the heading still closes the core', () => {
    expect(effective.compose({ core: 'Call get_state first.\n', instructions: '' })).toBe(
      'Call get_state first.\n\n## Instructions\n\n\n',
    );
  });

  test.each(actorTypeSchema.options)(
    'Given the Default prompt of the %s, when it is read, then it is its core.md, the heading, then its instructions.md, the heading once',
    (actorType) => {
      const prompt = defaults.promptOf(actorType);
      const core = defaults.coreOf(actorType).trimEnd();
      const instructions = defaults.instructionsOf(actorType).trim();

      expect(prompt.startsWith(core)).toBe(true);
      expect(prompt.endsWith(`\n\n${INSTRUCTIONS_HEADING}\n\n${instructions}\n`)).toBe(true);
      expect(prompt.split(`\n${INSTRUCTIONS_HEADING}\n`)).toHaveLength(2);
    },
  );
});

// The parts of a Default prompt as the files would hold them, with their revisions.
const CORE: PromptRevisionRecord = {
  hash: 'core-hash',
  actorType: 'resolver',
  part: 'core',
  text: 'Call get_state first.\n',
};
const DEFAULT_INSTRUCTIONS: PromptRevisionRecord = {
  hash: 'instructions-hash',
  actorType: 'resolver',
  part: 'instructions',
  text: 'Be thorough.\n',
};

describe('EffectivePromptUtils.effectiveOf: the active version, else the Default instructions', () => {
  test('Given no active version, when the Effective prompt is read, then it is the core and the Default instructions, with both revisions and no version', () => {
    expect(
      effective.effectiveOf({
        core: CORE,
        defaultInstructions: DEFAULT_INSTRUCTIONS,
        version: null,
      }),
    ).toEqual({
      text: 'Call get_state first.\n\n## Instructions\n\nBe thorough.\n',
      versionId: null,
      coreRevision: 'core-hash',
      defaultInstructionsRevision: 'instructions-hash',
    });
  });

  test('Given an active version, when the Effective prompt is read, then the version replaces the Default instructions after the same core, and no Default instructions’ revision is recorded', () => {
    expect(
      effective.effectiveOf({
        core: CORE,
        defaultInstructions: DEFAULT_INSTRUCTIONS,
        version: { versionId: 'version-3', text: '\nWork my way.\n\n' },
      }),
    ).toEqual({
      text: 'Call get_state first.\n\n## Instructions\n\nWork my way.\n',
      versionId: 'version-3',
      coreRevision: 'core-hash',
      defaultInstructionsRevision: null,
    });
  });

  test.each(actorTypeSchema.options)(
    'Given the %s’s files and no active version, when the Effective prompt is read, then it is its Default prompt, each revision its part’s',
    (actorType) => {
      const prompt = effective.effectiveOf({
        core: defaults.coreRevisionOf(actorType),
        defaultInstructions: defaults.instructionsRevisionOf(actorType),
        version: null,
      });

      expect(prompt.text).toBe(defaults.promptOf(actorType));
      expect([prompt.coreRevision, prompt.defaultInstructionsRevision]).toEqual([
        defaults.revisionOf(defaults.coreOf(actorType)),
        defaults.revisionOf(defaults.instructionsOf(actorType)),
      ]);
    },
  );
});

describe('DefaultPromptsUtils.revisionOf', () => {
  test('Given a text, when its revision is read, then it is the sha256 of its UTF-8 bytes, in hexadecimal', () => {
    expect(defaults.revisionOf('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(defaults.revisionOf('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  test('Given the files as they are, when their revisions are listed, then each actor has its core and its instructions, eight in all, each hash its text’s', () => {
    const revisions = defaults.revisions();

    expect(revisions.map(({ actorType, part }) => `${actorType}/${part}`)).toEqual([
      'triage/core',
      'triage/instructions',
      'resolver/core',
      'resolver/instructions',
      'planner/core',
      'planner/instructions',
      'publisher/core',
      'publisher/instructions',
    ]);
    revisions.forEach((revision) => {
      expect(revision.hash).toBe(defaults.revisionOf(revision.text));
    });
    expect(revisions[2]?.text).toBe(defaults.coreOf('resolver'));
    expect(new Set(revisions.map((revision) => revision.hash)).size).toBe(8);
  });
});
