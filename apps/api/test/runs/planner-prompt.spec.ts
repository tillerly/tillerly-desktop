import { describe, expect, test } from 'vitest';
import { PlannerPromptUtils } from '../../src/runs/planning/utils/planner-prompt.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import type { PromptTemplate } from '../../src/runs/planning/planning.interface';
import type { PlannerTurn, RunPrompt } from '../../src/runs/runs.interface';
import { DEFAULT_PROMPT, NO_PROMPT_RECORDED, versionPrompt } from './run-prompt-fixtures';

// `PlannerPromptUtils`: a resumed conversation is only the new messages, nothing missing, after the
// plan's repositories as they are now when the dashboard told of a change; a new one puts the
// instructions before `## The human says`; a lost one replays the transcript; one repositories line
// with its path, its code host's repository, its ticket project and its two pages; the epic's
// sentence; and `turnPromptOf` — a turn that starts its conversation records its template's prompt,
// one that resumes it what the conversation started with, whatever was activated since.

const prompts = new PlannerPromptUtils(new PromptRendererUtils());

describe('PlannerPromptUtils.build', () => {
  test('Given a resumed conversation, when the prompt is built, then it is only the new messages', () => {
    // when
    const prompt = prompts.build({
      template: 'Plan {{planTitle}}',
      variables: { planTitle: 'x' },
      transcript: [],
      pending: [
        { role: 'user', content: 'first' },
        { role: 'user', content: 'second' },
      ],
      resuming: true,
    });

    // then
    expect(prompt).toEqual({ text: 'first\n\nsecond', missing: [] });
  });

  test("Given a resumed conversation the dashboard told of a change of the plan's repositories, when the prompt is built, then the repositories as they are now come first, then the new messages in order, the dashboard's named", () => {
    // when
    const prompt = prompts.build({
      template: 'Plan {{planTitle}}',
      variables: { planTitle: 'x', repositories: '- `svc` at `/p/svc`\n- `web` at `/p/web`' },
      transcript: [],
      pending: [
        {
          role: 'system',
          content: 'Ada added web to the plan. The planner reads it from its next turn.',
        },
        { role: 'user', content: 'Read it' },
      ],
      resuming: true,
    });

    // then
    expect(prompt).toEqual({
      text: "## The plan's repositories now\n\n- `svc` at `/p/svc`\n- `web` at `/p/web`\n\n## New messages\n\n**Dashboard:** Ada added web to the plan. The planner reads it from its next turn.\n\nRead it",
      missing: [],
    });
  });

  test('Given a new conversation, when the prompt is built, then the instructions come before the message', () => {
    // when
    const prompt = prompts.build({
      template: 'Plan {{planTitle}}',
      variables: { planTitle: 'Refunds' },
      transcript: [],
      pending: [{ role: 'user', content: 'Let us plan' }],
      resuming: false,
    });

    // then
    expect(prompt.text).toBe('Plan Refunds\n\n## The human says\n\nLet us plan');
  });

  test('Given a lost conversation with history, when the prompt is built, then the transcript is replayed', () => {
    // when
    const prompt = prompts.build({
      template: 'Plan',
      variables: {},
      transcript: [
        { role: 'user', content: 'Idea' },
        { role: 'agent', content: 'Question 1?' },
      ],
      pending: [{ role: 'user', content: 'Answer 1' }],
      resuming: false,
    });

    // then
    expect(prompt.text).toContain('**Human:** Idea\n\n**Planner:** Question 1?');
    expect(prompt.text.endsWith('## The human says\n\nAnswer 1')).toBe(true);
  });
});

describe('PlannerPromptUtils.repositoriesBlock', () => {
  test('Given repositories, when listed, then each line has its path, its repository on the code host, its ticket project and the pages of its Documentation', () => {
    expect(
      prompts.repositoriesBlock([
        {
          name: 'svc',
          path: '/p/svc',
          codeHostRepo: 'ws/svc',
          ticketProjectKey: 'ACME',
          adrLocation: 'https://acme.atlassian.net/wiki/pages/43',
          domainLocation: 'https://acme.atlassian.net/wiki/pages/44',
        },
        {
          name: 'web',
          path: '/p/web',
          codeHostRepo: null,
          ticketProjectKey: null,
          adrLocation: null,
          domainLocation: null,
        },
      ]),
    ).toBe(
      [
        "- `svc` at `/p/svc` (code host repository ws/svc, ticket project ACME, ADRs' index https://acme.atlassian.net/wiki/pages/43, domain model https://acme.atlassian.net/wiki/pages/44)",
        "- `web` at `/p/web` (code host repository none, ticket project not set, ADRs' index none, domain model none)",
      ].join('\n'),
    );
  });
});

describe('PlannerPromptUtils.epicSentenceOf', () => {
  test('Given an epic, a new one asked for, and none, when the planner is told, then each says what happens at publish', () => {
    expect([
      prompts.epicSentenceOf({ epicKey: 'PAYX-1300', createEpic: false }),
      prompts.epicSentenceOf({ epicKey: null, createEpic: true }),
      prompts.epicSentenceOf({ epicKey: null, createEpic: false }),
    ]).toEqual([
      'The tickets of this plan belong to the epic PAYX-1300: read it before your first question.',
      'A new epic is created for this plan when it is published.',
      'This plan has no epic: its tickets are published without one.',
    ]);
  });
});

// A planner turn on plan-1: the harness conversation it resumes, none when it starts one, and what that
// conversation started with.
const turnOn = (harnessSessionId: string | null, conversationPrompt: RunPrompt): PlannerTurn => ({
  id: 'plan-1',
  title: 'Checkout retries',
  epicKey: null,
  createEpic: false,
  harnessSessionId,
  conversationPrompt,
  repositories: [],
  messages: [],
});

// The templates of a turn prepared now: its owner's active version 2, or the Default instructions.
const ON_V2: PromptTemplate = { text: 'Plan {{planTitle}} my way', prompt: versionPrompt('v2') };
const ON_V1 = versionPrompt('v1');
const ON_DEFAULT: PromptTemplate = { text: 'Plan {{planTitle}}', prompt: DEFAULT_PROMPT };

describe('PlannerPromptUtils.turnPromptOf: what a planner turn records of its prompt', () => {
  test.each([
    ['its owner’s active version', ON_V2, ON_V1],
    ['the Default prompt', ON_DEFAULT, ON_V1],
    [
      'the Default prompt, after a reassign cleared a conversation of the old owner',
      ON_DEFAULT,
      NO_PROMPT_RECORDED,
    ],
  ])(
    'Given a turn with no conversation to resume, on %s, when its prompt is recorded, then it is its template’s — whatever an earlier conversation recorded — and it starts the conversation',
    (_, template, earlier) => {
      expect(prompts.turnPromptOf(turnOn(null, earlier), template)).toEqual({
        prompt: template.prompt,
        planConversation: { planId: 'plan-1', starts: true },
      });
    },
  );

  test.each([
    ['started on v1, its owner on v2 since', ON_V2, ON_V1],
    ['started on v1, its owner back on the Default', ON_DEFAULT, ON_V1],
    ['started on the Default prompt, its owner on v2 since', ON_V2, DEFAULT_PROMPT],
    ['that recorded nothing, started before T7', ON_V2, NO_PROMPT_RECORDED],
  ])(
    'Given a turn that resumes a conversation %s, when its prompt is recorded, then it is what the conversation started with, and it starts nothing',
    (_, template, startedWith) => {
      expect(prompts.turnPromptOf(turnOn('session-1', startedWith), template)).toEqual({
        prompt: startedWith,
        planConversation: { planId: 'plan-1', starts: false },
      });
    },
  );
});
