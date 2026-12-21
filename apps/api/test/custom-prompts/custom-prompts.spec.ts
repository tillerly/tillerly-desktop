import type { AppConfig } from '../../src/config/config.interface';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { DestinationLimitsUtils } from '../../src/policies/utils/destination-limits.utils';
import { PolicyLimitsUtils } from '../../src/policies/utils/policy-limits.utils';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { ActorType } from '../../src/actors/actors.types';
import { loadApiPaths } from '../../src/config/api-paths';
import { CustomPromptMapper } from '../../src/custom-prompts/custom-prompt.mapper';
import {
  CUSTOM_PROMPT_MAX_LENGTH,
  CUSTOM_PROMPT_PLACEHOLDERS,
} from '../../src/custom-prompts/custom-prompts.constants';
import { CustomPromptsService } from '../../src/custom-prompts/custom-prompts.service';
import type { PromptSource, PromptView } from '../../src/custom-prompts/custom-prompts.types';
import {
  createPromptBodySchema,
  promptActorParamSchema,
  revisionHashParamSchema,
  saveDraftBodySchema,
  saveVersionBodySchema,
  versionNumberParamSchema,
} from '../../src/custom-prompts/custom-prompts.validators';
import { PrismaCustomPromptRepository } from '../../src/custom-prompts/prisma/prisma-custom-prompt.repository';
import { PrismaPromptRevisionRepository } from '../../src/custom-prompts/prisma/prisma-prompt-revision.repository';
import { PromptRevisionMapper } from '../../src/custom-prompts/prompt-revision.mapper';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import { PolicyQueriesService } from '../../src/policies/policy-queries.service';
import { PolicyMapper } from '../../src/policies/policy.mapper';
import { PrismaPolicyRepository } from '../../src/policies/prisma/prisma-policy.repository';
import { PolicyPromptUtils } from '../../src/policies/utils/policy-prompt.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { addMember, migratedDatabase, type TestDatabase } from '../integration/database';

// A member's Custom prompts on PostgreSQL: named prompts of all four actors, each with one draft
// saved only as its editor read it, versions numbered by prompt and never changed, at most one active
// version per member and actor — set in one write whoever sets it at once —, an archive refused while
// the prompt is active; each member's alone. Every case has a member of its own: a version is never
// deleted, so a case leaves what it wrote.
//
// The library of a member with none — the four actors in order, each its parts, their revisions, no
// prompt, nothing active, its placeholders —; open prompts by actor, oldest first, with their
// latest version, an archived one left out; a prompt from the default (its draft the Default
// instructions, their revision remembered and recorded), blank (the Publisher's), from a version
// (its text; another actor's or another member's version not found); a rename, refused once
// archived; a draft saved from its read and refused `DRAFT_CHANGED` from the same read, two such
// saves at once one saved and one refused, a draft naming an unknown placeholder kept, an unknown
// id not found; versions 1 and 2, then 1 restored as 3 with 2 untouched and the draft 1's; a
// version naming unknown placeholders refused with none written; three versions saved at once
// numbered 1 to 3; a number no version has not found, read or restored; a Resolver version 2 and a
// Planner version active at once, read by the library and `activeVersionOf`; a Planner version
// under the Resolver not found, and refused by
// `active_prompt_versions_version_id_member_id_actor_type_fkey` written directly; another member's
// version not found; two activations at once leave one row; back to the default twice deletes
// nothing; an archive refused `PROMPT_IS_ACTIVE`, then archived after back to the default, out of
// the library and still read with its versions, a second archive not found; an archived prompt's
// version not activated, its draft, a version and a restore refused; an archive and an activation
// at once never leave the prompt both archived and active; another member reads and changes none of
// a member's prompt; the database refuses a draft and a version over the most, and a version whose
// actor is not its prompt's; the bodies' and the paths' schemas.
//
// The library's `policyNote`: a member with no Policy has none; a command secret of the Resolver's
// is in its note exactly as `PolicyPromptUtils.noteOf` writes it, the three others none.

let db: TestDatabase;

const defaults = new DefaultPromptsUtils(loadApiPaths(), new EffectivePromptUtils());
const mapper = new CustomPromptMapper();

const policies = () =>
  new PrismaPolicyRepository(
    db.prisma,
    new PolicyMapper(),
    new PrismaErrorsUtils(),
    db.transactions,
  );

const service = () =>
  new CustomPromptsService(
    new PrismaCustomPromptRepository(db.prisma, mapper, new PrismaErrorsUtils(), db.transactions),
    new PrismaPromptRevisionRepository(db.prisma, new PromptRevisionMapper()),
    mapper,
    defaults,
    new CustomPromptRulesUtils(new PromptRendererUtils()),
    db.transactions,
    new PolicyQueriesService(
      { port: 4100 } as AppConfig,
      policies(),
      new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
      new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
    ),
    new PolicyPromptUtils(),
  );

// A member of the development organization of the case's own.
const aMember = async (name: string): Promise<OwnerRef> => ({
  tenantId: DEVELOPMENT_SEED.organizationId,
  memberId: await addMember(db.prisma, `${name}-${randomUUID().slice(0, 8)}`),
});

const BLANK: PromptSource = { kind: 'blank' };
const FROM_DEFAULT: PromptSource = { kind: 'default' };

const create = (owner: OwnerRef, actorType: ActorType, name: string, from: PromptSource = BLANK) =>
  service().create(owner, { actorType, name, from });

// The prompt's draft set to a text, as the editor saves it.
const draft = async (owner: OwnerRef, prompt: PromptView, text: string): Promise<string> => {
  const current = await service().view(owner, prompt.id);
  const saved = await service().saveDraft(owner, prompt.id, {
    text,
    expectedUpdatedAt: current.draft.updatedAt,
  });
  return saved.updatedAt;
};

// A version of the text: the draft set to it, then saved.
const versionOf = async (owner: OwnerRef, prompt: PromptView, text: string) => {
  await draft(owner, prompt, text);
  return service().saveVersion(owner, prompt.id, null);
};

const activeRowsOf = (owner: OwnerRef) =>
  db.prisma.activePromptVersion.findMany({ where: { memberId: owner.memberId } });

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

describe("A member's prompt library on PostgreSQL", () => {
  test('Given a member with no Custom prompt nor Policy, when they read the library, then each of the four actors shows its Default prompt, its parts and their revisions, no prompt, nothing active, its placeholders and no Policy note', async () => {
    const owner = await aMember('ada');

    const library = await service().library(owner);

    expect(library.actors.map((actor) => actor.actorType)).toEqual([
      'triage',
      'resolver',
      'planner',
      'publisher',
    ]);
    library.actors.forEach((actor) => {
      expect(actor).toEqual({
        actorType: actor.actorType,
        default: {
          core: defaults.coreOf(actor.actorType),
          instructions: defaults.instructionsOf(actor.actorType),
          coreRevision: defaults.revisionOf(defaults.coreOf(actor.actorType)),
          instructionsRevision: defaults.revisionOf(defaults.instructionsOf(actor.actorType)),
        },
        prompts: [],
        active: null,
        placeholders: CUSTOM_PROMPT_PLACEHOLDERS[actor.actorType],
        policyNote: '',
      });
    });
  });

  test("Given a command secret of the member's Policy for the resolver, when the library is read, then the resolver's Policy note is what a resolver session is told after its prompt, and the other actors have none", async () => {
    const owner = await aMember('noa');
    await policies().addCommandSecret(owner, {
      variable: 'GCP_TOKEN',
      command: 'gcloud auth print-access-token',
      agents: ['resolver'],
    });

    const library = await service().library(owner);

    const resolver = library.actors.find((actor) => actor.actorType === 'resolver');
    expect(resolver?.policyNote).toBe(
      // The secret's command is the Runner's to run before the session, not a command the session is
      // given: the note names the variable alone.
      new PolicyPromptUtils().noteOf({
        commands: [],
        destinations: [],
        secrets: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
      }),
    );
    expect(resolver?.policyNote).toContain('$GCP_TOKEN');
    expect(
      library.actors
        .filter((actor) => actor.actorType !== 'resolver')
        .map((actor) => actor.policyNote),
    ).toEqual(['', '', '']);
  });

  test('Given prompts of two actors and one archived, when the library is read, then each actor lists its open ones, oldest first, with their latest version', async () => {
    const owner = await aMember('ben');
    const first = await create(owner, 'resolver', 'Careful');
    const second = await create(owner, 'resolver', 'Quick');
    const planner = await create(owner, 'planner', 'Planning');
    const gone = await create(owner, 'resolver', 'Gone');
    await versionOf(owner, first, 'Resolve {{repoName}}.');
    await versionOf(owner, first, 'Resolve {{repoName}} with care.');
    await service().archive(owner, gone.id);

    const library = await service().library(owner);

    const resolver = library.actors.find((actor) => actor.actorType === 'resolver');
    expect(
      resolver?.prompts.map((prompt) => ({ id: prompt.id, latest: prompt.latestVersion })),
    ).toEqual([
      { id: first.id, latest: 2 },
      { id: second.id, latest: null },
    ]);
    expect(
      library.actors
        .find((actor) => actor.actorType === 'planner')
        ?.prompts.map((prompt) => prompt.name),
    ).toEqual([planner.name]);
  });
});

describe('A Custom prompt made from a source', () => {
  test('Given the default, when a prompt is made from it, then its draft is the Default instructions as the file holds them, and it remembers their revision, which is recorded', async () => {
    const owner = await aMember('cleo');

    const made = await create(owner, 'resolver', 'From the default', FROM_DEFAULT);

    const revision = defaults.revisionOf(defaults.instructionsOf('resolver'));
    expect(made).toMatchObject({
      actorType: 'resolver',
      name: 'From the default',
      originRevision: revision,
      fromFirstVersion: false,
      archived: false,
      draft: { text: defaults.instructionsOf('resolver') },
      versions: [],
    });
    expect(await db.prisma.promptRevision.count({ where: { hash: revision } })).toBe(1);
  });

  test('Given nothing, when a prompt is made blank, then its draft is empty and it remembers no revision', async () => {
    const owner = await aMember('dan');

    expect(await create(owner, 'publisher', 'Blank')).toMatchObject({
      actorType: 'publisher',
      originRevision: null,
      draft: { text: '' },
    });
  });

  test("Given a version, when a prompt is made from it, then its draft is the version's text; a version of another actor, or another member's, is not found", async () => {
    const owner = await aMember('eve');
    const other = await aMember('finn');
    const source = await create(owner, 'planner', 'Source');
    const version = await versionOf(owner, source, 'Plan {{planTitle}} from {{repositoryPath2}}.');
    const from: PromptSource = { kind: 'version', versionId: version.id };

    const made = await create(owner, 'planner', 'Copy', from);

    expect(made).toMatchObject({
      originRevision: null,
      draft: { text: 'Plan {{planTitle}} from {{repositoryPath2}}.' },
    });
    await expect(create(owner, 'resolver', 'Wrong actor', from)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    await expect(create(other, 'planner', 'Not mine', from)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
  });

  test('Given a prompt, when it is renamed, then it carries the new name; archived, it is not found', async () => {
    const owner = await aMember('gus');
    const prompt = await create(owner, 'triage', 'Old name');

    expect(await service().rename(owner, prompt.id, 'New name')).toMatchObject({
      name: 'New name',
    });
    await service().archive(owner, prompt.id);
    await expect(service().rename(owner, prompt.id, 'Again')).rejects.toMatchObject({
      code: 'PROMPT_NOT_FOUND',
    });
  });
});

describe("A Custom prompt's draft", () => {
  test('Given the instant its editor read, when the draft is saved, then it holds the text and answers its new instant; a save from the same read is refused, and changes nothing', async () => {
    const owner = await aMember('hana');
    const prompt = await create(owner, 'resolver', 'Draft');
    const read = prompt.draft.updatedAt;

    const saved = await service().saveDraft(owner, prompt.id, {
      text: 'First {{repoName}}',
      expectedUpdatedAt: read,
    });

    expect(saved.updatedAt).not.toBe(read);
    await expect(
      service().saveDraft(owner, prompt.id, { text: 'Second', expectedUpdatedAt: read }),
    ).rejects.toMatchObject({ code: 'DRAFT_CHANGED' });
    expect((await service().view(owner, prompt.id)).draft).toEqual({
      text: 'First {{repoName}}',
      updatedAt: saved.updatedAt,
    });
  });

  test('Given two saves from the same read at once, when they land, then one is saved and the other refused', async () => {
    const owner = await aMember('ines');
    const prompt = await create(owner, 'resolver', 'Two tabs');

    const results = await Promise.allSettled(
      ['From one tab', 'From another'].map((text) =>
        service().saveDraft(owner, prompt.id, { text, expectedUpdatedAt: prompt.draft.updatedAt }),
      ),
    );

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  test('Given a draft naming a placeholder its actor never fills, when it is saved, then it is kept: a draft never runs', async () => {
    const owner = await aMember('jon');
    const prompt = await create(owner, 'triage', 'Draft with a typo');

    await draft(owner, prompt, 'Triage {{repoNmae}}.');

    expect((await service().view(owner, prompt.id)).draft.text).toBe('Triage {{repoNmae}}.');
  });

  test('Given an id of none of the member’s prompts, when its draft is saved, then it is not found', async () => {
    const owner = await aMember('kai');

    await expect(
      service().saveDraft(owner, 'no-such-prompt', {
        text: 'x',
        expectedUpdatedAt: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ code: 'PROMPT_NOT_FOUND' });
  });
});

describe("A Custom prompt's versions", () => {
  test('Given a draft saved as versions 1 and 2, when version 1 is restored, then version 3 holds its text, version 2 is untouched, and the draft is version 1’s', async () => {
    const owner = await aMember('lea');
    const prompt = await create(owner, 'resolver', 'Versions');
    const one = await versionOf(owner, prompt, 'Resolve {{repoName}}, one.');
    await draft(owner, prompt, 'Resolve {{repoName}}, two.');
    const two = await service().saveVersion(owner, prompt.id, 'The second');

    const three = await service().restore(owner, prompt.id, 1);

    expect([one.number, two.number, three.number]).toEqual([1, 2, 3]);
    expect(three.text).toBe('Resolve {{repoName}}, one.');
    expect(await service().version(owner, prompt.id, 2)).toEqual(two);
    expect(two.description).toBe('The second');
    const view = await service().view(owner, prompt.id);
    expect(view.draft.text).toBe('Resolve {{repoName}}, one.');
    expect(view.versions.map((version) => version.number)).toEqual([1, 2, 3]);
  });

  test('Given an editor open on a draft, when a version is restored meanwhile, then the editor’s next save from its read is refused, and the restored text kept', async () => {
    const owner = await aMember('lou');
    const prompt = await create(owner, 'resolver', 'Restored under an editor');
    await versionOf(owner, prompt, 'Resolve {{repoName}}, one.');
    await draft(owner, prompt, 'Resolve {{repoName}}, typing.');
    const read = (await service().view(owner, prompt.id)).draft.updatedAt;

    await service().restore(owner, prompt.id, 1);

    await expect(
      service().saveDraft(owner, prompt.id, { text: 'Typed on', expectedUpdatedAt: read }),
    ).rejects.toMatchObject({ code: 'DRAFT_CHANGED' });
    expect((await service().view(owner, prompt.id)).draft.text).toBe('Resolve {{repoName}}, one.');
  });

  test('Given a draft naming a placeholder its actor never fills, when it is saved as a version, then it is refused naming it, and no version is written', async () => {
    const owner = await aMember('max');
    const prompt = await create(owner, 'triage', 'Typo');
    await draft(owner, prompt, 'Triage {{repoNmae}} in {{worktreesDir}}.');

    await expect(service().saveVersion(owner, prompt.id, null)).rejects.toMatchObject({
      code: 'UNKNOWN_PLACEHOLDERS',
      placeholders: ['repoNmae', 'worktreesDir'],
      message: 'These placeholders are not filled for the Triage: {{repoNmae}}, {{worktreesDir}}',
    });
    expect(await db.prisma.promptVersion.count({ where: { promptId: prompt.id } })).toBe(0);
  });

  test('Given three versions saved at once, when they land, then each has its own number, 1 to 3', async () => {
    const owner = await aMember('nia');
    const prompt = await create(owner, 'planner', 'At once');
    await draft(owner, prompt, 'Plan {{planTitle}}.');

    const results = await Promise.allSettled(
      [1, 2, 3].map(() => service().saveVersion(owner, prompt.id, null)),
    );

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled', 'fulfilled']);
    expect(
      (await db.prisma.promptVersion.findMany({ where: { promptId: prompt.id } }))
        .map((version) => version.number)
        .sort(),
    ).toEqual([1, 2, 3]);
  });

  test('Given a number no version has, when it is read or restored, then it is not found', async () => {
    const owner = await aMember('omar');
    const prompt = await create(owner, 'resolver', 'Empty');

    await expect(service().version(owner, prompt.id, 1)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    await expect(service().restore(owner, prompt.id, 1)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
  });
});

describe('The active version', () => {
  test('Given version 2 of a Resolver prompt and a Planner version, when both are activated, then the member has two active rows, and the library and activeVersionOf name them', async () => {
    const owner = await aMember('pia');
    const resolver = await create(owner, 'resolver', 'Resolver');
    await versionOf(owner, resolver, 'Resolve {{repoName}}, one.');
    const two = await versionOf(owner, resolver, 'Resolve {{repoName}}, two.');
    const planner = await create(owner, 'planner', 'Planner');
    const plan = await versionOf(owner, planner, 'Plan {{planTitle}}.');

    await service().activate(owner, 'resolver', two.id);
    await service().activate(owner, 'planner', plan.id);

    expect(await activeRowsOf(owner)).toHaveLength(2);
    expect(
      (await service().library(owner)).actors.find((actor) => actor.actorType === 'resolver')
        ?.active,
    ).toEqual({ promptId: resolver.id, versionId: two.id, number: 2, name: 'Resolver' });
    expect(await service().activeVersionOf(owner, 'resolver')).toEqual({
      versionId: two.id,
      text: 'Resolve {{repoName}}, two.',
    });
    expect(await service().activeVersionOf(owner, 'triage')).toBeNull();
  });

  test('Given a Planner version, when it is activated for the Resolver, then it is not found, and the database refuses it written directly', async () => {
    const owner = await aMember('quin');
    const planner = await create(owner, 'planner', 'Planner');
    const plan = await versionOf(owner, planner, 'Plan {{planTitle}}.');

    await expect(service().activate(owner, 'resolver', plan.id)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    await expect(
      db.prisma.activePromptVersion.create({
        data: {
          tenantId: owner.tenantId,
          memberId: owner.memberId,
          actorType: 'resolver',
          versionId: plan.id,
        },
      }),
    ).rejects.toThrow('active_prompt_versions_version_id_member_id_actor_type_fkey');
    expect(await activeRowsOf(owner)).toEqual([]);
  });

  test("Given another member's version, when it is activated, then it is not found", async () => {
    const owner = await aMember('rae');
    const other = await aMember('sam');
    const prompt = await create(other, 'resolver', 'Theirs');
    const version = await versionOf(other, prompt, 'Resolve {{repoName}}.');

    await expect(service().activate(owner, 'resolver', version.id)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
  });

  test('Given two versions activated at once, when both land, then the member has one active row, one of the two', async () => {
    const owner = await aMember('tia');
    const prompt = await create(owner, 'resolver', 'Race');
    const one = await versionOf(owner, prompt, 'Resolve {{repoName}}, one.');
    const two = await versionOf(owner, prompt, 'Resolve {{repoName}}, two.');

    const results = await Promise.allSettled(
      [one, two].map((version) => service().activate(owner, 'resolver', version.id)),
    );

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    const rows = await activeRowsOf(owner);
    expect(rows).toHaveLength(1);
    expect([one.id, two.id]).toContain(rows[0]?.versionId);
  });

  test('Given an active version, when the member goes back to the default, then none is active and no version is deleted; a second time changes nothing', async () => {
    const owner = await aMember('uma');
    const prompt = await create(owner, 'triage', 'Triage');
    const version = await versionOf(owner, prompt, 'Triage {{repoName}}.');
    await service().activate(owner, 'triage', version.id);

    await service().deactivate(owner, 'triage');
    await service().deactivate(owner, 'triage');

    expect(await activeRowsOf(owner)).toEqual([]);
    expect(await service().version(owner, prompt.id, 1)).toEqual(version);
  });
});

describe('An archived Custom prompt', () => {
  test('Given a prompt holding the active version, when it is archived, then it is refused; back to the default, it is archived, leaves the library, and stays readable with its versions', async () => {
    const owner = await aMember('vic');
    const prompt = await create(owner, 'resolver', 'Archived');
    const version = await versionOf(owner, prompt, 'Resolve {{repoName}}.');
    await service().activate(owner, 'resolver', version.id);

    await expect(service().archive(owner, prompt.id)).rejects.toMatchObject({
      code: 'PROMPT_IS_ACTIVE',
    });
    await service().deactivate(owner, 'resolver');
    await service().archive(owner, prompt.id);

    expect(
      (await service().library(owner)).actors.find((actor) => actor.actorType === 'resolver')
        ?.prompts,
    ).toEqual([]);
    expect(await service().view(owner, prompt.id)).toMatchObject({ archived: true });
    expect(await service().version(owner, prompt.id, 1)).toEqual(version);
    await expect(service().archive(owner, prompt.id)).rejects.toMatchObject({
      code: 'PROMPT_NOT_FOUND',
    });
  });

  test('Given an archived prompt, when its version is activated, its draft saved, a version saved or restored, then each is refused', async () => {
    const owner = await aMember('wes');
    const prompt = await create(owner, 'resolver', 'Closed');
    const version = await versionOf(owner, prompt, 'Resolve {{repoName}}.');
    const read = (await service().view(owner, prompt.id)).draft.updatedAt;
    await service().archive(owner, prompt.id);

    await expect(service().activate(owner, 'resolver', version.id)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    await expect(
      service().saveDraft(owner, prompt.id, { text: 'x', expectedUpdatedAt: read }),
    ).rejects.toMatchObject({ code: 'PROMPT_NOT_FOUND' });
    await expect(service().saveVersion(owner, prompt.id, null)).rejects.toMatchObject({
      code: 'PROMPT_NOT_FOUND',
    });
    await expect(service().restore(owner, prompt.id, 1)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    expect(await activeRowsOf(owner)).toEqual([]);
  });

  test('Given an archive and an activation of the same prompt at once, when both land, then the prompt is not both archived and active', async () => {
    const owner = await aMember('xia');
    const prompt = await create(owner, 'planner', 'Both at once');
    const version = await versionOf(owner, prompt, 'Plan {{planTitle}}.');

    await Promise.allSettled([
      service().archive(owner, prompt.id),
      service().activate(owner, 'planner', version.id),
    ]);

    const archived = (await service().view(owner, prompt.id)).archived;
    expect({ archived, active: (await activeRowsOf(owner)).length }).not.toEqual({
      archived: true,
      active: 1,
    });
  });
});

describe("Two members' Custom prompts", () => {
  test("Given a member's prompt, when another member reads or changes it, then it is not found, and nothing of it changes", async () => {
    const owner = await aMember('yan');
    const other = await aMember('zoe');
    const prompt = await create(owner, 'resolver', 'Mine', FROM_DEFAULT);
    await versionOf(owner, prompt, 'Resolve {{repoName}}.');
    const before = await service().view(owner, prompt.id);
    const notFound = { code: 'PROMPT_NOT_FOUND' };

    await expect(service().view(other, prompt.id)).rejects.toMatchObject(notFound);
    await expect(service().rename(other, prompt.id, 'Theirs')).rejects.toMatchObject(notFound);
    await expect(
      service().saveDraft(other, prompt.id, {
        text: 'x',
        expectedUpdatedAt: before.draft.updatedAt,
      }),
    ).rejects.toMatchObject(notFound);
    await expect(service().saveVersion(other, prompt.id, null)).rejects.toMatchObject(notFound);
    await expect(service().archive(other, prompt.id)).rejects.toMatchObject(notFound);
    await expect(service().version(other, prompt.id, 1)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    await expect(service().restore(other, prompt.id, 1)).rejects.toMatchObject({
      code: 'VERSION_NOT_FOUND',
    });
    expect((await service().library(other)).actors.flatMap((actor) => actor.prompts)).toEqual([]);
    expect(await service().view(owner, prompt.id)).toEqual(before);
  });
});

describe('What PostgreSQL holds of the Custom prompts', () => {
  test('Given a write that skips the service, when a draft or a version is longer than the most, then the database refuses it', async () => {
    const owner = await aMember('abe');
    const prompt = await create(owner, 'resolver', 'Long');
    const tooLong = 'a'.repeat(CUSTOM_PROMPT_MAX_LENGTH + 1);

    await expect(
      db.prisma.promptDraft.updateMany({ where: { promptId: prompt.id }, data: { text: tooLong } }),
    ).rejects.toThrow('prompt_drafts_text_length');
    await expect(
      db.prisma.promptVersion.create({
        data: {
          tenantId: owner.tenantId,
          promptId: prompt.id,
          memberId: owner.memberId,
          actorType: 'resolver',
          number: 1,
          text: tooLong,
        },
      }),
    ).rejects.toThrow('prompt_versions_text_length');
  });

  test("Given a version written directly with another actor than its prompt's, when it is inserted, then the database refuses it", async () => {
    const owner = await aMember('bea');
    const prompt = await create(owner, 'resolver', 'Resolver');

    await expect(
      db.prisma.promptVersion.create({
        data: {
          tenantId: owner.tenantId,
          promptId: prompt.id,
          memberId: owner.memberId,
          actorType: 'planner',
          number: 1,
          text: 'Plan {{planTitle}}.',
        },
      }),
    ).rejects.toThrow('prompt_versions_prompt_id_member_id_actor_type_fkey');
  });
});

describe('The requests of /api/prompts', () => {
  test('Given a body, when a prompt is made, then the three sources pass and a name blank once trimmed does not', () => {
    const sources = [{ kind: 'blank' }, { kind: 'default' }, { kind: 'version', versionId: 'v1' }];
    sources.forEach((from) => {
      expect(
        createPromptBodySchema.safeParse({ actorType: 'publisher', name: ' Mine ', from }).data,
      ).toEqual({ actorType: 'publisher', name: 'Mine', from });
    });
    expect(
      createPromptBodySchema.safeParse({ actorType: 'resolver', name: '  ', from: sources[0] })
        .success,
    ).toBe(false);
    expect(
      createPromptBodySchema.safeParse({
        actorType: 'resolver',
        name: 'x',
        from: { kind: 'version' },
      }).success,
    ).toBe(false);
  });

  test('Given a draft, when its body is read, then its text is kept as written, empty allowed, refused longer than the most, and its instant must be ISO', () => {
    const at = '2026-11-26T10:00:00.000Z';
    expect(saveDraftBodySchema.parse({ text: '  \n', expectedUpdatedAt: at })).toEqual({
      text: '  \n',
      expectedUpdatedAt: at,
    });
    expect(
      saveDraftBodySchema.safeParse({
        text: 'a'.repeat(CUSTOM_PROMPT_MAX_LENGTH + 1),
        expectedUpdatedAt: at,
      }).success,
    ).toBe(false);
    expect(
      saveDraftBodySchema.safeParse({ text: 'x', expectedUpdatedAt: 'yesterday' }).success,
    ).toBe(false);
  });

  test('Given the paths and a version’s body, when they are read, then every actor passes, a number is 1 or more, a hash is 64 hex, and a description is trimmed and optional', () => {
    expect(promptActorParamSchema.safeParse('publisher').success).toBe(true);
    expect(promptActorParamSchema.safeParse('builder').success).toBe(false);
    expect(versionNumberParamSchema.parse('2')).toBe(2);
    expect(versionNumberParamSchema.safeParse('0').success).toBe(false);
    expect(revisionHashParamSchema.safeParse('a'.repeat(64)).success).toBe(true);
    expect(revisionHashParamSchema.safeParse('A'.repeat(64)).success).toBe(false);
    expect(saveVersionBodySchema.parse({})).toEqual({});
    expect(saveVersionBodySchema.parse({ description: ' Tighter ' })).toEqual({
      description: 'Tighter',
    });
  });
});
