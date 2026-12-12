import { describe, expect, test } from 'vitest';
import { loadApiPaths } from '../../src/config/api-paths';
import { CustomPromptMapper } from '../../src/custom-prompts/custom-prompt.mapper';
import { CUSTOM_PROMPT_PLACEHOLDERS } from '../../src/custom-prompts/custom-prompts.constants';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import type { DefaultPromptView } from '../../src/custom-prompts/custom-prompts.types';

// CustomPromptMapper: rows in, the contract the dashboard imports out; and the Default prompt
// as the library shows it (DefaultPromptsUtils.defaultOf).
//
// The library's summary (its latest version or none), a whole prompt (archived or not, its
// versions), the library of four actors with one active and each actor's `policyNote` (`''` for
// none), a version's row; `DefaultPromptsUtils.defaultOf` and `instructionsRevisionOf`.

const mapper = new CustomPromptMapper();
const defaults = new DefaultPromptsUtils(loadApiPaths(), new EffectivePromptUtils());

const AT = new Date('2026-11-26T10:00:00.000Z');
const LATER = new Date('2026-11-26T11:00:00.000Z');

const DEFAULT: DefaultPromptView = {
  core: 'The core.',
  instructions: 'The instructions.',
  coreRevision: 'c'.repeat(64),
  instructionsRevision: 'i'.repeat(64),
};

// What a resolver session is told of its member's Policy after its prompt.
const RESOLVER_NOTE =
  "\n\n## What your member's Policy gives this session\n\n- `$GCP_TOKEN` is set.";

describe('CustomPromptMapper', () => {
  test('Given a prompt read from its draft, when it is mapped for the library, then it carries its actor, its latest version or none, and its draft’s instant in ISO', () => {
    const row = (versions: { number: number }[]) => ({
      updatedAt: AT,
      prompt: {
        id: 'p1',
        actorType: 'resolver' as const,
        name: 'Careful',
        fromFirstVersion: true,
        versions,
      },
    });

    expect(mapper.toSummaryRecord(row([{ number: 3 }]))).toEqual({
      actorType: 'resolver',
      summary: {
        id: 'p1',
        name: 'Careful',
        latestVersion: 3,
        draftUpdatedAt: '2026-11-26T10:00:00.000Z',
        fromFirstVersion: true,
      },
    });
    expect(mapper.toSummaryRecord(row([])).summary.latestVersion).toBeNull();
  });

  test('Given a whole prompt, when it is mapped, then it says whether it is archived, and lists its versions with their dates in ISO', () => {
    const row = (archivedAt: Date | null) => ({
      text: 'Resolve {{repoName}}.',
      updatedAt: LATER,
      prompt: {
        id: 'p1',
        actorType: 'planner' as const,
        name: 'Plans',
        originRevision: 'i'.repeat(64),
        fromFirstVersion: false,
        archivedAt,
        versions: [{ id: 'v1', number: 1, description: 'First', createdAt: AT }],
      },
    });

    expect(mapper.toView(row(null))).toEqual({
      id: 'p1',
      actorType: 'planner',
      name: 'Plans',
      originRevision: 'i'.repeat(64),
      fromFirstVersion: false,
      archived: false,
      draft: { text: 'Resolve {{repoName}}.', updatedAt: '2026-11-26T11:00:00.000Z' },
      versions: [
        { id: 'v1', number: 1, description: 'First', createdAt: '2026-11-26T10:00:00.000Z' },
      ],
    });
    expect(mapper.toView(row(LATER)).archived).toBe(true);
  });

  test("Given the member's prompts, an active version and a Policy note, when the library is built, then each of the four actors has its own, its default, its placeholders, its active version or none, and its Policy note", () => {
    const library = mapper.toLibraryView(
      {
        prompts: [
          mapper.toSummaryRecord({
            updatedAt: AT,
            prompt: {
              id: 'p1',
              actorType: 'resolver',
              name: 'Careful',
              fromFirstVersion: false,
              versions: [{ number: 2 }],
            },
          }),
        ],
        active: [
          mapper.toActiveRecord({
            actorType: 'resolver',
            versionId: 'v2',
            version: { number: 2, promptId: 'p1', prompt: { name: 'Careful' } },
          }),
        ],
      },
      () => DEFAULT,
      (actorType) => (actorType === 'resolver' ? RESOLVER_NOTE : ''),
    );

    expect(library.actors.map((actor) => actor.actorType)).toEqual([
      'triage',
      'resolver',
      'planner',
      'publisher',
    ]);
    expect(library.actors[1]).toEqual({
      actorType: 'resolver',
      default: DEFAULT,
      prompts: [
        {
          id: 'p1',
          name: 'Careful',
          latestVersion: 2,
          draftUpdatedAt: '2026-11-26T10:00:00.000Z',
          fromFirstVersion: false,
        },
      ],
      active: { promptId: 'p1', versionId: 'v2', number: 2, name: 'Careful' },
      placeholders: CUSTOM_PROMPT_PLACEHOLDERS.resolver,
      policyNote: RESOLVER_NOTE,
    });
    expect(library.actors[0]).toMatchObject({ prompts: [], active: null, policyNote: '' });
  });

  test('Given a draft read for a version, when it is mapped, then it carries its actor, its text and its instant in ISO; and a write states its instant, never left to the clock', () => {
    expect(
      mapper.toDraftState({
        text: 'Triage {{repoName}}.',
        updatedAt: AT,
        prompt: { actorType: 'triage' },
      }),
    ).toEqual({
      actorType: 'triage',
      text: 'Triage {{repoName}}.',
      updatedAt: '2026-11-26T10:00:00.000Z',
    });
    expect(
      mapper.toDraftData({ text: 'Triage {{repoName}}.', updatedAt: '2026-11-26T11:00:00.000Z' }),
    ).toEqual({ text: 'Triage {{repoName}}.', updatedAt: LATER });
  });

  test("Given a version to add, when its row is written, then its member and its organization are the owner's, and its number the one given", () => {
    expect(
      mapper.toVersionData(
        { tenantId: 'org-1', memberId: 'm-1' },
        { promptId: 'p1', actorType: 'triage', text: 'Triage {{repoName}}.', description: null },
        4,
      ),
    ).toEqual({
      tenantId: 'org-1',
      memberId: 'm-1',
      promptId: 'p1',
      actorType: 'triage',
      number: 4,
      text: 'Triage {{repoName}}.',
      description: null,
    });
  });
});

describe('DefaultPromptsUtils for the library', () => {
  test("Given an actor, when its Default prompt is read for the library, then each part is its file's text with its sha256, and the instructions' revision is the one a prompt made from the default remembers", () => {
    expect(defaults.defaultOf('publisher')).toEqual({
      core: defaults.coreOf('publisher'),
      instructions: defaults.instructionsOf('publisher'),
      coreRevision: defaults.revisionOf(defaults.coreOf('publisher')),
      instructionsRevision: defaults.revisionOf(defaults.instructionsOf('publisher')),
    });
    expect(defaults.instructionsRevisionOf('publisher')).toEqual({
      hash: defaults.revisionOf(defaults.instructionsOf('publisher')),
      actorType: 'publisher',
      part: 'instructions',
      text: defaults.instructionsOf('publisher'),
    });
  });
});
