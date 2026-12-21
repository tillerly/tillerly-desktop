import { describe, expect, test } from 'vitest';
import {
  answeringOf,
  briefByOf,
  composerHintOf,
  composerPlaceholderOf,
  conversationOf,
  draftAfterRefusal,
  isBrief,
  messageTextOf,
  isSendShortcut,
  SCROLL_ANCHOR,
  sendLabelOf,
  sessionOf,
  speakerOf,
} from './chat';
import { planMessage, planTicket } from '@/mocks/fixtures/plans';

// The rules of the conversation without a DOM: the session a message links to, what the answering
// bubble says, the composer's word, placeholder, shortcut and hint, the scroll anchor and the
// brief and who signs it, a refused message given back before what was typed meanwhile, who signs a
// human message and "You" in a notice of the viewer's own plan.

describe('sessionOf', () => {
  test("Given a message of each speaker tied to a run, when its session is linked, then the answer's and the dashboard's are, the human's is not", () => {
    expect([
      sessionOf(planMessage({ role: 'user', runId: 'run-turn-1' })),
      sessionOf(planMessage({ role: 'agent', runId: 'run-turn-1' })),
      sessionOf(planMessage({ role: 'system', runId: 'run-publish-1' })),
      sessionOf(planMessage({ role: 'system', runId: null })),
    ]).toEqual([null, 'run-turn-1', 'run-publish-1', null]);
  });
});

describe('answeringOf', () => {
  test('Given a turn with a blocked reason, a running one and a queued one, when the bubble says what it does, then waiting names the reason', () => {
    expect([
      answeringOf({
        status: 'queued',
        blockedReason: 'The prompt needs these settings: confluenceSpaceId',
      }),
      answeringOf({ status: 'running', blockedReason: null }),
      answeringOf({ status: 'queued', blockedReason: null }),
    ]).toEqual([
      { phase: 'waiting', reason: 'The prompt needs these settings: confluenceSpaceId' },
      { phase: 'running' },
      { phase: 'queued' },
    ]);
  });
});

describe('the composer', () => {
  test('Given answers picked, when Send is drawn, then it counts them; with none it sends the message', () => {
    expect([sendLabelOf(2), sendLabelOf(0)]).toEqual(['chat.send.answers', 'chat.send.message']);
  });

  test('Given a turn in progress, when the composer is drawn, then its placeholder says the message waits for it', () => {
    const turn = {
      id: 'run-turn-2',
      actorType: 'planner',
      status: 'running',
      blockedReason: null,
      startedAt: null,
    } as const;
    expect([composerPlaceholderOf(turn), composerPlaceholderOf(null)]).toEqual([
      'chat.placeholder.answering',
      'chat.placeholder.idle',
    ]);
  });

  test('Given Enter with and without ⌘ or Ctrl, when a key is pressed, then only ⌘ Enter and Ctrl Enter send', () => {
    expect([
      isSendShortcut({ key: 'Enter', metaKey: true, ctrlKey: false }),
      isSendShortcut({ key: 'Enter', metaKey: false, ctrlKey: true }),
      isSendShortcut({ key: 'Enter', metaKey: false, ctrlKey: false }),
      isSendShortcut({ key: 'a', metaKey: true, ctrlKey: false }),
    ]).toEqual([true, true, false, false]);
  });

  test("Given each speaker, when the column scrolls, then it is to the human's last message", () => {
    expect([SCROLL_ANCHOR.user, SCROLL_ANCHOR.agent, SCROLL_ANCHOR.system]).toEqual([
      true,
      false,
      false,
    ]);
  });

  test('Given the first message and a later one, when the brief is named, then only the human’s first is', () => {
    expect([
      isBrief(0, planMessage({ role: 'user' })),
      isBrief(1, planMessage({ role: 'user' })),
      isBrief(0, planMessage({ role: 'agent' })),
    ]).toEqual([true, false, false]);
  });

  test('Given questions open and none, when the composer says what is beside Send, then the recommendations are preselected, else the keys (D146)', () => {
    expect([composerHintOf(2), composerHintOf(0)]).toEqual(['preselected', 'shortcut']);
  });
});

describe('draftAfterRefusal', () => {
  test('Given a message refused, when nothing was typed meanwhile, then it comes back as it was', () => {
    expect(draftAfterRefusal({ sent: 'Split the badge.', typed: '  ' })).toBe('Split the badge.');
  });

  test('Given a message refused, when the next one was typed meanwhile, then it comes back before it', () => {
    expect(draftAfterRefusal({ sent: 'Split the badge.', typed: 'Keep it short.' })).toBe(
      'Split the badge.\n\nKeep it short.',
    );
  });
});

describe('speakerOf', () => {
  const bea = { id: 'member-bea', name: 'Bea' };

  test('Given the brief of a plan Tillerly opened to hold a Builder ticket’s ticket, when its byline names it, then Tillerly signs it; a person’s brief is theirs, and a later message has none', () => {
    const user = planMessage({ role: 'user' });
    const held = { owner: bea, ticketDrafts: [planTicket({ origin: 'imported' })] };
    const written = { owner: bea, ticketDrafts: [planTicket({ origin: 'planned' })] };

    expect(briefByOf(0, user, held, true)).toBe('Tillerly');
    expect(briefByOf(0, user, written, true)).toBe('You');
    expect(briefByOf(0, user, written, false)).toBe('Bea');
    expect(briefByOf(1, user, held, true)).toBeNull();
  });

  test("Given a human message, when the plan is the viewer's, then it is theirs; on a colleague's, it is its owner's", () => {
    expect(speakerOf({ role: 'user' }, bea, true)).toBe('You');
    expect(speakerOf({ role: 'user' }, bea, false)).toBe('Bea');
    expect(speakerOf({ role: 'agent' }, bea, false)).toBe('Planner');
  });
});

describe('messageTextOf', () => {
  const owner = { id: 'member-ada', name: 'Ada Lovelace' };
  const notice = planMessage({
    role: 'system',
    content: 'Ada Lovelace added api to the plan. The planner reads it from its next turn.',
  });

  test('Given the dashboard’s notice of what the owner did, when the owner reads it, then it names them You; a colleague reads their name', () => {
    expect([messageTextOf(notice, owner, true), messageTextOf(notice, owner, false)]).toEqual([
      'You added api to the plan. The planner reads it from its next turn.',
      'Ada Lovelace added api to the plan. The planner reads it from its next turn.',
    ]);
  });

  test('Given the planner’s notice, or a message of the owner that starts with their name, when it is read, then it is as written', () => {
    const planner = planMessage({ role: 'system', content: 'The planner added api to the plan.' });
    const said = planMessage({ role: 'user', content: 'Ada Lovelace agrees.' });
    expect([messageTextOf(planner, owner, true), messageTextOf(said, owner, true)]).toEqual([
      'The planner added api to the plan.',
      'Ada Lovelace agrees.',
    ]);
  });
});

describe('conversationOf', () => {
  const ofBuilder = (startedWithoutPlan: boolean) => ({
    builderTicket: { id: 'bt-1', key: 'PAYX-1', startedWithoutPlan },
  });

  test.each([
    ['its owner, on a plan of Plans', { builderTicket: null }, true, 'owner'],
    ['a colleague, on a plan of Plans', { builderTicket: null }, false, 'colleague'],
    ['its owner, on the plan of a ticket started with a plan', ofBuilder(false), true, 'owner'],
    ['its owner, on the plan of a ticket started without one', ofBuilder(true), true, 'holder'],
    ['a colleague, on the plan of a ticket started without one', ofBuilder(true), false, 'holder'],
  ])('Given %s, then the page shows the conversation: %s', (_who, plan, mine, shown) => {
    expect(conversationOf(plan, mine)).toBe(shown);
  });
});
