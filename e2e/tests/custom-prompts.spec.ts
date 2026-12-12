import type { APIResponse } from '@playwright/test';
import { expect, test } from './support/answers';
import { platformCall } from './support/platform';
import { seedPromptedSession } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type {
  ActorPromptsRow,
  BuiltinPromptBlockRow,
  PromptBlockRow,
  PromptDraftRow,
  PromptLibraryRow,
  PromptRevisionRow,
  PromptRow,
  PromptVersionRow,
  RefusalRow,
  SessionPromptRow,
} from './support/support.interface';
import type { PromptAgent } from './support/support.types';

// `/api/prompts` driven as the dashboard calls it, by the development seed's person signed in: the
// library of four actors, each Default's instructions opening on the actor's role; a Resolver
// prompt from the default, its revision read back; a draft saved, a stale one refused
// `DRAFT_CHANGED`; a version with an unknown placeholder refused; versions 1 and 2, 1 restored as
// 3; version 2 activated and marked, refused under the Planner, its archive refused
// `PROMPT_IS_ACTIVE`; back to the default, archived, out of the library, still read; a blank
// Publisher prompt renamed; a blank name, a draft too long and an unknown actor refused
// `REQUEST_REJECTED`; three resolver sessions seeded with the prompt their start recorded
// (`seedPromptedSession`), `GET /api/runs/:id` answering each one's prompt; and the blocks — the
// library, search, block, duplicate, change, refusals and deletion, then the platform's token
// creating, moving and deleting a built-in block, the person's library following each, the person
// refused the platform's route.
//
// The page itself is `prompts.spec.ts`. Each seeded session's prompt: a version with its prompt's
// name and number, the first version, the default with its two revisions; the core's revision read
// back as its text.
//
// The longest text of a Custom prompt the API takes, in characters: the tests import nothing of the API.
const CUSTOM_PROMPT_MAX_LENGTH = 100_000;

const AGENTS: readonly PromptAgent[] = ['triage', 'resolver', 'planner', 'publisher'];

// One actor's part of the library, as GET /prompts answers it.
const actorOf = async (api: StackApi, actorType: PromptAgent): Promise<ActorPromptsRow> => {
  const found = (await api.get<PromptLibraryRow>('/prompts')).actors.find(
    (actor) => actor.actorType === actorType,
  );
  expect(found, `the library of the ${actorType}`).toBeDefined();
  return found as ActorPromptsRow;
};

// What a refusal answered: its status and its code.
const refusalOf = async (response: APIResponse) => ({
  status: response.status(),
  code: ((await response.json()) as RefusalRow).code,
});

// The prompt's draft set to a text, from the instant it was last read at, as the editor saves it.
const saveDraft = async (api: StackApi, id: string, text: string): Promise<PromptDraftRow> => {
  const prompt = await api.get<PromptRow>(`/prompts/${id}`);
  const saved = await api.attempt('PUT', `/prompts/${id}/draft`, {
    text,
    expectedUpdatedAt: prompt.draft.updatedAt,
  });
  expect(saved.status(), `PUT /prompts/${id}/draft`).toBe(200);
  return { text, updatedAt: ((await saved.json()) as PromptDraftRow).updatedAt };
};

// Custom prompts, drafts and versions: a member keeps named prompts of each of the four actors,
// each with a draft saved as its editor read it and versions never changed, and activates one version
// per actor — through /api/prompts as the signed-in dashboard calls it. A session records which prompt
// it ran, and its page reads it.
test.describe('/api/prompts: a member’s Custom prompts, their drafts, versions and active ones', () => {
  test('Given the member signed in, when they make a Resolver prompt from the default, save its draft, are refused a stale draft and a placeholder its sessions never fill, save versions, restore one, activate one, are refused its archive, go back to the default and archive it, then each answer says so', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    // The stack's database outlives a run: every actor starts on its Default prompt.
    await Promise.all(
      AGENTS.map((actorType) => api.write('DELETE', `/prompts/active/${actorType}`)),
    );

    // The library: the four actors in order, each on its Default prompt — its Core instructions, then
    // its Default instructions, which open on the actor's role — with its placeholders.
    const library = await api.get<PromptLibraryRow>('/prompts');
    expect(library.actors.map((actor) => actor.actorType)).toEqual(AGENTS);
    library.actors.forEach((actor) => {
      expect(actor.active).toBeNull();
      expect(actor.default.coreRevision).toMatch(/^[0-9a-f]{64}$/);
    });
    expect(library.actors.map((actor) => actor.default.instructions.split('.')[0])).toEqual([
      'You are an automated Triage Engineer for the {{repoName}} repository',
      'You are an autonomous AI Software Engineer',
      'You are the Planner of the plan "{{planTitle}}"',
      expect.any(String),
    ]);
    expect(library.actors[1]?.default.core).toMatch(/^You run unattended and nobody can answer/);
    expect(library.actors[1]?.placeholders).toEqual(
      expect.arrayContaining(['repoName', 'worktreesDir']),
    );
    expect(library.actors[0]?.placeholders).not.toContain('worktreesDir');

    // Made from the default: its draft is the Default instructions, and it remembers their revision,
    // which reads back as their text.
    const name = `Careful ${Date.now()}`;
    const made = await api.create<PromptRow>('/prompts', {
      actorType: 'resolver',
      name,
      from: { kind: 'default' },
    });
    const resolverDefault = (await actorOf(api, 'resolver')).default;
    expect(made).toMatchObject({
      actorType: 'resolver',
      name,
      originRevision: resolverDefault.instructionsRevision,
      fromFirstVersion: false,
      archived: false,
      draft: { text: resolverDefault.instructions },
      versions: [],
    });
    const revision = await api.get<PromptRevisionRow>(`/prompt-revisions/${made.originRevision}`);
    expect(revision).toMatchObject({
      actorType: 'resolver',
      part: 'instructions',
      text: resolverDefault.instructions,
    });

    // The draft saved as read; a save from the same read again is refused.
    const read = made.draft.updatedAt;
    const saved = await api.attempt('PUT', `/prompts/${made.id}/draft`, {
      text: 'Resolve {{repoNmae}}.',
      expectedUpdatedAt: read,
    });
    expect(saved.status()).toBe(200);
    expect(
      await refusalOf(
        await api.attempt('PUT', `/prompts/${made.id}/draft`, {
          text: 'From another tab',
          expectedUpdatedAt: read,
        }),
      ),
    ).toEqual({ status: 409, code: 'DRAFT_CHANGED' });

    // A draft naming a placeholder the Resolver's sessions never fill is kept, but no version of it.
    const unknown = await api.attempt('POST', `/prompts/${made.id}/versions`, {});
    expect(unknown.status()).toBe(400);
    expect((await unknown.json()) as RefusalRow).toEqual({
      code: 'UNKNOWN_PLACEHOLDERS',
      message: 'These placeholders are not filled for the Resolver: {{repoNmae}}',
    });

    // Versions 1 and 2; version 1 restored as version 3, version 2 untouched, the draft version 1's.
    await saveDraft(api, made.id, 'Resolve one ticket of {{repoName}} at a time.');
    const one = await api.create<PromptVersionRow>(`/prompts/${made.id}/versions`, {});
    await saveDraft(api, made.id, 'Resolve {{repoName}} in {{worktreesDir}}.');
    const two = await api.create<PromptVersionRow>(`/prompts/${made.id}/versions`, {
      description: '  Names the worktrees  ',
    });
    const three = await api.create<PromptVersionRow>(`/prompts/${made.id}/versions/1/restore`, {});
    expect([one, two, three].map((version) => [version.number, version.text])).toEqual([
      [1, 'Resolve one ticket of {{repoName}} at a time.'],
      [2, 'Resolve {{repoName}} in {{worktreesDir}}.'],
      [3, 'Resolve one ticket of {{repoName}} at a time.'],
    ]);
    expect(two.description).toBe('Names the worktrees');
    expect(await api.get<PromptVersionRow>(`/prompts/${made.id}/versions/2`)).toMatchObject({
      number: 2,
      text: 'Resolve {{repoName}} in {{worktreesDir}}.',
    });
    expect((await api.get<PromptRow>(`/prompts/${made.id}`)).draft.text).toBe(
      'Resolve one ticket of {{repoName}} at a time.',
    );

    // Version 2 activated: the library marks it; under another actor it is not found; its prompt
    // cannot be archived while it holds it.
    await api.write('PUT', '/prompts/active/resolver', { versionId: two.id });
    expect((await actorOf(api, 'resolver')).active).toEqual({
      promptId: made.id,
      versionId: two.id,
      number: 2,
      name,
    });
    expect(
      await refusalOf(await api.attempt('PUT', '/prompts/active/planner', { versionId: two.id })),
    ).toEqual({ status: 404, code: 'VERSION_NOT_FOUND' });
    expect(await refusalOf(await api.attempt('DELETE', `/prompts/${made.id}`))).toEqual({
      status: 409,
      code: 'PROMPT_IS_ACTIVE',
    });

    // Back to the default, then archived: out of the library, still readable with its versions.
    await api.write('DELETE', '/prompts/active/resolver');
    expect((await actorOf(api, 'resolver')).active).toBeNull();
    expect((await api.attempt('DELETE', `/prompts/${made.id}`)).status()).toBe(204);
    expect((await actorOf(api, 'resolver')).prompts.map((prompt) => prompt.id)).not.toContain(
      made.id,
    );
    expect(await api.get<PromptRow>(`/prompts/${made.id}`)).toMatchObject({ archived: true });
    expect((await api.get<PromptVersionRow>(`/prompts/${made.id}/versions/1`)).number).toBe(1);
  });

  test('Given the member signed in, when they make a blank Publisher prompt, rename it, and send a blank name, a draft too long and an unknown actor, then the prompt is theirs and each refusal is the request’s', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);

    const made = await api.create<PromptRow>('/prompts', {
      actorType: 'publisher',
      name: `Publishing ${Date.now()}`,
      from: { kind: 'blank' },
    });
    expect(made).toMatchObject({
      actorType: 'publisher',
      originRevision: null,
      draft: { text: '' },
    });
    const renamed = await api.attempt('PATCH', `/prompts/${made.id}`, { name: ' Release notes ' });
    expect(((await renamed.json()) as PromptRow).name).toBe('Release notes');
    expect((await actorOf(api, 'publisher')).prompts.map((prompt) => prompt.id)).toContain(made.id);

    const refused = await Promise.all(
      [
        api.attempt('POST', '/prompts', {
          actorType: 'triage',
          name: '   ',
          from: { kind: 'blank' },
        }),
        api.attempt('PUT', `/prompts/${made.id}/draft`, {
          text: 'a'.repeat(CUSTOM_PROMPT_MAX_LENGTH + 1),
          expectedUpdatedAt: made.draft.updatedAt,
        }),
        api.attempt('PUT', '/prompts/active/builder', { versionId: 'any' }),
      ].map(async (attempt) => refusalOf(await attempt)),
    );
    expect(refused).toEqual([
      { status: 400, code: 'REQUEST_REJECTED' },
      { status: 400, code: 'REQUEST_REJECTED' },
      { status: 400, code: 'REQUEST_REJECTED' },
    ]);
  });

  test('Given three of the member’s resolver sessions — one on version 2 of their Resolver prompt, one of the first version, one on the Default prompt —, when the dashboard reads each session, then each names the prompt it ran', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const name = `Ran ${Date.now()}`;
    const made = await api.create<PromptRow>('/prompts', {
      actorType: 'resolver',
      name,
      from: { kind: 'blank' },
    });
    await saveDraft(api, made.id, 'Resolve {{repoName}} with care.');
    await api.create<PromptVersionRow>(`/prompts/${made.id}/versions`, {});
    await saveDraft(api, made.id, 'Resolve {{repoName}} with more care.');
    const two = await api.create<PromptVersionRow>(`/prompts/${made.id}/versions`, {});
    const resolverDefault = (await actorOf(api, 'resolver')).default;
    await seedPromptedSession({
      id: 'e2e-version-prompt-session',
      versionId: two.id,
      coreRevision: resolverDefault.coreRevision,
      instructionsRevision: null,
      firstVersion: false,
    });
    await seedPromptedSession({
      id: 'e2e-first-version-prompt-session',
      versionId: null,
      coreRevision: null,
      instructionsRevision: null,
      firstVersion: true,
    });
    await seedPromptedSession({
      id: 'e2e-default-prompt-session',
      versionId: null,
      coreRevision: resolverDefault.coreRevision,
      instructionsRevision: resolverDefault.instructionsRevision,
      firstVersion: false,
    });

    const sessions = await Promise.all(
      [
        'e2e-version-prompt-session',
        'e2e-first-version-prompt-session',
        'e2e-default-prompt-session',
      ].map((id) => api.get<SessionPromptRow>(`/runs/${id}`)),
    );

    expect(sessions.map((session) => session.prompt)).toEqual([
      {
        kind: 'version',
        promptId: made.id,
        name,
        number: 2,
        coreRevision: resolverDefault.coreRevision,
      },
      { kind: 'firstVersion' },
      {
        kind: 'default',
        coreRevision: resolverDefault.coreRevision,
        instructionsRevision: resolverDefault.instructionsRevision,
      },
    ]);
    // The revision a session ran reads back as the text of the code's part.
    expect(
      (await api.get<PromptRevisionRow>(`/prompt-revisions/${resolverDefault.coreRevision}`)).part,
    ).toBe('core');
  });
});

// The name of the copy a duplicate of the built-in Testing block gets.
const TESTING_COPY = 'Testing (copy)';

// The member's library of blocks for an actor, or every one.
const blocksOf = (api: StackApi, search: string): Promise<PromptBlockRow[]> =>
  api.get<PromptBlockRow[]>(`/prompt-blocks${search}`);

// The library of blocks: the platform's built-in blocks, written by the migration and managed by
// a super admin through the platform API, and each member's own custom blocks — through
// /api/prompt-blocks as the signed-in dashboard calls it, and /api/platform/prompt-blocks with the
// platform's token from the server.
test.describe('/api/prompt-blocks: the library of blocks, built in and the member’s own', () => {
  test('Given the member signed in, when they read the Resolver’s library, search it, make a block, copy a built-in one, change and delete theirs, and try to change a built-in one or name a workflow tool, then each answer says so', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    // The stack's database outlives a run: a copy an earlier run left is deleted first.
    const leftovers = (await blocksOf(api, `?q=${encodeURIComponent(TESTING_COPY)}`)).filter(
      (block) => block.origin === 'custom',
    );
    await Promise.all(leftovers.map((block) => api.write('DELETE', `/prompt-blocks/${block.id}`)));

    // The Resolver's library: the general built-in blocks first, then the Resolver's, in their order.
    const resolver = await blocksOf(api, '?actor=resolver');
    const builtins = resolver.filter((block) => block.origin === 'builtin');
    expect(builtins.slice(0, 6).map((block) => block.id)).toEqual([
      'role-and-objective',
      'workflow',
      'constraints',
      'output-format',
      'context-gathering',
      'human-escalation',
    ]);
    expect(builtins.map((block) => block.id)).toEqual(
      expect.arrayContaining(['coding-standards', 'testing', 'code-review']),
    );
    expect(builtins.map((block) => block.id)).not.toContain('severity');
    expect((await blocksOf(api, '?actor=resolver&q=REGRESSION')).map((block) => block.id)).toEqual([
      'regression-tests',
    ]);

    // A block of their own, each actor once, its description left out.
    const stamp = Date.now();
    const mine = await api.create<PromptBlockRow>('/prompt-blocks', {
      name: `Careful ${stamp}`,
      actors: ['resolver', 'triage', 'resolver'],
      text: 'Read {{harnessRulesFiles}} first.',
    });
    expect(mine).toMatchObject({
      origin: 'custom',
      description: null,
      actors: ['resolver', 'triage'],
    });

    // A copy of the built-in Testing block: theirs, with its text.
    const testing = builtins.find((block) => block.id === 'testing');
    const copy = await api.create<PromptBlockRow>('/prompt-blocks/testing/duplicate', {
      origin: 'builtin',
    });
    expect(copy).toMatchObject({ origin: 'custom', name: TESTING_COPY, text: testing?.text });

    // Changed: its actors alone, checked against its text.
    const changed = await api.attempt('PATCH', `/prompt-blocks/${mine.id}`, {
      actors: ['planner'],
    });
    expect(((await changed.json()) as PromptBlockRow).actors).toEqual(['planner']);

    const refused = await Promise.all(
      [
        api.attempt('PATCH', '/prompt-blocks/testing', { text: 'Mine now.' }),
        api.attempt('DELETE', '/prompt-blocks/testing'),
        api.attempt('POST', '/prompt-blocks', {
          name: `Core ${stamp}`,
          actors: ['resolver'],
          text: 'Call claim_ticket first.',
        }),
        api.attempt('PATCH', `/prompt-blocks/${copy.id}`, { actors: ['planner'] }),
        api.attempt('POST', '/prompt-blocks/testing/duplicate', { origin: 'builtin' }),
        api.attempt('POST', '/prompt-blocks', { name: 'No actor', actors: [], text: 'x' }),
      ].map(async (attempt) => refusalOf(await attempt)),
    );
    expect(refused).toEqual([
      { status: 403, code: 'BUILTIN_BLOCK_READ_ONLY' },
      { status: 403, code: 'BUILTIN_BLOCK_READ_ONLY' },
      { status: 400, code: 'BLOCK_RESTATES_THE_CORE' },
      { status: 400, code: 'UNKNOWN_PLACEHOLDERS' },
      { status: 409, code: 'PROMPT_BLOCK_NAME_TAKEN' },
      { status: 400, code: 'REQUEST_REJECTED' },
    ]);

    // Deleted: gone from the library; the built-in block is as it was.
    await api.write('DELETE', `/prompt-blocks/${mine.id}`);
    await api.write('DELETE', `/prompt-blocks/${copy.id}`);
    const after = await blocksOf(api, '');
    expect(after.map((block) => block.id)).not.toContain(mine.id);
    expect(after.find((block) => block.id === 'testing')?.text).toBe(testing?.text);
  });

  test('Given the platform’s token on the server, when a super admin creates a built-in block, moves it first and deletes it, then the member’s library follows each change, and the member is refused the platform’s routes', async ({
    page,
    request,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    // The stack's database outlives a run: a block an earlier run left is deleted first.
    const before = (await (
      await platformCall(request, 'GET', '/prompt-blocks')
    ).json()) as BuiltinPromptBlockRow[];
    await Promise.all(
      before
        .filter((block) => block.id.startsWith('e2e-block-'))
        .map((block) => platformCall(request, 'DELETE', `/prompt-blocks/${block.id}`)),
    );
    const id = `e2e-block-${Date.now()}`;

    const created = await platformCall(request, 'POST', '/prompt-blocks', {
      id,
      name: `E2E ${id}`,
      description: 'A block the e2e made.',
      actors: ['publisher'],
      text: 'Keep the drafts as they are.',
    });
    expect(created.status(), await created.text()).toBe(201);
    // With no position, it is the last of the built-in blocks.
    const listed = await blocksOf(api, '?actor=publisher');
    expect(listed.filter((block) => block.origin === 'builtin').at(-1)?.id).toBe(id);

    const moved = await platformCall(request, 'PATCH', `/prompt-blocks/${id}`, { position: 0 });
    expect(((await moved.json()) as BuiltinPromptBlockRow).position).toBe(0);
    expect((await blocksOf(api, '?actor=publisher'))[0]?.id).toBe(id);

    const fromTheDashboard = await api.attempt('DELETE', `/platform/prompt-blocks/${id}`);
    expect(fromTheDashboard.ok()).toBe(false);

    const deleted = await platformCall(request, 'DELETE', `/prompt-blocks/${id}`);
    expect(deleted.status()).toBe(204);
    expect((await blocksOf(api, '')).map((block) => block.id)).not.toContain(id);
  });
});
