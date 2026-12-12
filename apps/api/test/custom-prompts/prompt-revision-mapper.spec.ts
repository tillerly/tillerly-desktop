import { describe, expect, test } from 'vitest';
import { PromptRevisionMapper } from '../../src/custom-prompts/prompt-revision.mapper';

// `PromptRevisionMapper`: revisions written as the columns of `prompt_revisions`, in their order,
// when each was first seen left to the database; and a row read for `GET
// /api/prompt-revisions/:hash`, every field, its instant in ISO.

describe('PromptRevisionMapper', () => {
  test('Given two revisions, when they are mapped to the columns of prompt_revisions, then each column lists them in their order and when they were first seen is left to the database', () => {
    expect(
      new PromptRevisionMapper().toColumns([
        {
          hash: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
          actorType: 'publisher',
          part: 'instructions',
          text: 'abc',
        },
        {
          hash: '3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d',
          actorType: 'resolver',
          part: 'core',
          text: 'b',
        },
      ]),
    ).toStrictEqual({
      hashes: [
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
        '3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d',
      ],
      actorTypes: ['publisher', 'resolver'],
      parts: ['instructions', 'core'],
      texts: ['abc', 'b'],
    });
  });

  test('Given a row of prompt_revisions, when it is mapped for GET /api/prompt-revisions/:hash, then its actor, its part, its text and when it was first seen, in ISO, are answered', () => {
    expect(
      new PromptRevisionMapper().toView({
        actorType: 'resolver',
        part: 'core',
        text: 'abc',
        firstSeenAt: new Date('2026-11-26T09:00:00.000Z'),
      }),
    ).toStrictEqual({
      actorType: 'resolver',
      part: 'core',
      text: 'abc',
      firstSeenAt: '2026-11-26T09:00:00.000Z',
    });
  });
});
