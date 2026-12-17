import { describe, expect, test } from 'vitest';
import type { DomainEventsService } from '../../src/domain-events/domain-events.service';
import type { DomainEventListener } from '../../src/domain-events/domain-events.types';
import type { PlanPublishingService } from '../../src/plans/publishing/plan-publishing.service';
import type { PlanConversationRepository } from '../../src/plans/plan-conversation.repository';
import { PlanRunListener } from '../../src/plans/plan-run-listener.service';
import { PUBLISH_OUTCOME } from '../../src/plans/publishing/publishing.constants';
import type { NewPlanMessage } from '../../src/plans/plans.interface';
import type { PlansService } from '../../src/plans/plans.service';
import type { PlanStatus, RunEndFacts } from '../../src/plans/plans.types';
import type { RunEventsService } from '../../src/runs/dispatch/run-events.service';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { RunFinishedEvent, RunPrompt, RunStartedEvent } from '../../src/runs/runs.interface';
import { DEFAULT_PROMPT, versionPrompt } from '../runs/run-prompt-fixtures';
import type { RunFinishedListener, RunStartedListener } from '../../src/runs/runs.types';
import type { RunsService } from '../../src/runs/views/runs.service';

// `PlanRunListener` over stand-ins of its edges, through the outbox: a publisher cancelled while it
// waited ends the publishing and says so once; the same end delivered again adds nothing; another
// actor's end touches no publishing. And a planner turn's start records its conversation's prompt
// only when it starts the conversation — not a resumed turn, nor another actor's session. A turn's end
// queues another only after an answer: one that said nothing gives its messages back and waits.
const ended = (facts: Partial<RunEndFacts>): RunEndFacts => ({
  runId: 'run-1',
  actorType: 'publisher',
  status: 'cancelled',
  projectId: null,
  planId: 'plan-1',
  planTicketId: null,
  followUpTicketId: null,
  error: null,
  ...facts,
});

// A conversation's prompt as PlanConversationRepository.recordPrompt was asked to write it.
interface RecordedPrompt {
  planId: string;
  prompt: RunPrompt;
}

// The listener over stand-ins: `finishes` is what each call of PlanPublishingService.finish answers
// (a status while the plan was publishing, null after); the messages it added and the conversations'
// prompts it recorded are returned.
const listenerWith = (finishes: (PlanStatus | null)[]) => {
  const messages: NewPlanMessage[] = [];
  const finished: string[] = [];
  const prompts: RecordedPrompt[] = [];
  let onRunFinished: DomainEventListener<'RunFinished'> = () => Promise.resolve();
  let onRunStarted: RunStartedListener = () => Promise.resolve();
  const listener = new PlanRunListener(
    {
      onStarted: (handler: RunStartedListener) => {
        onRunStarted = handler;
      },
      onFinished: () => undefined,
    } as unknown as RunEventsService,
    {
      on: (_name: string, handler: DomainEventListener<'RunFinished'>) => {
        onRunFinished = handler;
      },
    } as unknown as DomainEventsService,
    { get: () => Promise.resolve({ summary: 'Published 3 tickets' }) } as unknown as RunsService,
    {} as PlansService,
    {
      addMessage: (message: NewPlanMessage) => {
        messages.push(message);
        return Promise.resolve();
      },
      recordPrompt: (planId: string, prompt: RunPrompt) => {
        prompts.push({ planId, prompt });
        return Promise.resolve();
      },
    } as unknown as PlanConversationRepository,
    {
      finish: (planId: string) => {
        finished.push(planId);
        return Promise.resolve(finishes.shift() ?? null);
      },
    } as unknown as PlanPublishingService,
    {} as RunQueueService,
  );
  listener.onModuleInit();
  const deliver = (facts: Partial<RunEndFacts>) =>
    onRunFinished({ id: 1, event: { name: 'RunFinished', payload: ended(facts) } } as Parameters<
      DomainEventListener<'RunFinished'>
    >[0]);
  const start = (event: RunStartedEvent) => onRunStarted(event);
  return { deliver, start, messages, finished, prompts };
};

describe("PlanRunListener: a publisher's end, from the outbox", () => {
  test('Given a publisher cancelled while it waited, when its end is delivered, then the plan leaves publishing and says so once', async () => {
    const { deliver, messages } = listenerWith(['publish_failed']);

    await deliver({ status: 'cancelled' });

    expect(messages).toEqual([
      {
        planId: 'plan-1',
        role: 'system',
        content: `${PUBLISH_OUTCOME.incomplete}\n\nPublished 3 tickets`,
        runId: 'run-1',
      },
    ]);
  });

  test('Given the same end delivered again, when the plan is no longer publishing, then no second message is added', async () => {
    const { deliver, messages } = listenerWith(['published', null]);

    await deliver({ status: 'succeeded' });
    await deliver({ status: 'succeeded' });

    expect(messages.map((message) => message.content.split('\n')[0])).toEqual([
      PUBLISH_OUTCOME.published,
    ]);
  });

  test('Given the end of a session of another actor, when it is delivered, then the publishing of no plan is touched', async () => {
    const { deliver, finished, messages } = listenerWith(['published']);

    await deliver({ actorType: 'planner' });
    await deliver({ actorType: 'resolver', planId: null });

    expect({ finished, messages }).toEqual({ finished: [], messages: [] });
  });
});

describe("PlanRunListener: a planner turn's start records what its conversation started with", () => {
  test.each([
    ['a version of its owner’s Custom prompt', versionPrompt('version-2')],
    ['the Default instructions', DEFAULT_PROMPT],
  ])(
    'Given a planner turn that starts its plan’s conversation on %s, when it starts, then the plan’s conversation records its version and revisions',
    async (_, prompt) => {
      const { start, prompts } = listenerWith([]);

      await start({
        runId: 'run-1',
        prompt,
        planConversation: { planId: 'plan-1', starts: true },
      });

      expect(prompts).toEqual([{ planId: 'plan-1', prompt }]);
    },
  );

  test('Given a planner turn that resumes its plan’s conversation, when it starts, then nothing is recorded: the conversation keeps what it started with', async () => {
    const { start, prompts } = listenerWith([]);

    await start({
      runId: 'run-1',
      prompt: versionPrompt('version-2'),
      planConversation: { planId: 'plan-1', starts: false },
    });

    expect(prompts).toEqual([]);
  });

  test('Given a session of another actor, when it starts, then no conversation is recorded', async () => {
    const { start, prompts } = listenerWith([]);

    await start({ runId: 'run-1', prompt: versionPrompt('version-2'), planConversation: null });

    expect(prompts).toEqual([]);
  });
});

// A planner's end as the dispatch announces it, its answer as the test says.
const turnEnded = (summary: string | null): RunFinishedEvent => ({
  runId: 'run-1',
  owner: { tenantId: 'org-1', memberId: 'member-1' },
  actorType: 'planner',
  slot: 1,
  projectId: null,
  planId: 'plan-1',
  planTicketId: null,
  status: 'succeeded',
  summary,
  error: null,
  failureKind: null,
  sessionId: 'session-1',
});

// The listener over a conversation that holds messages no turn read: the ones the human wrote
// meanwhile, and, once a turn gives its own back, those.
const conversationWith = (writtenMeanwhile: number) => {
  const OF_THE_TURN = 1;
  const messages: NewPlanMessage[] = [];
  const turns: string[] = [];
  const sessions: (string | null)[] = [];
  let unanswered = writtenMeanwhile;
  let onFinished: RunFinishedListener = () => Promise.resolve();
  new PlanRunListener(
    {
      onStarted: () => undefined,
      onFinished: (handler: RunFinishedListener) => {
        onFinished = handler;
      },
    } as unknown as RunEventsService,
    { on: () => undefined } as unknown as DomainEventsService,
    {} as RunsService,
    {
      getOrThrow: () => Promise.resolve({ owner: turnEnded(null).owner }),
    } as unknown as PlansService,
    {
      addMessage: (message: NewPlanMessage) => Promise.resolve(void messages.push(message)),
      unbindRunMessages: () => {
        unanswered += OF_THE_TURN;
        return Promise.resolve();
      },
      setHarnessSession: (_owner: object, _planId: string, session: string | null) =>
        Promise.resolve(void sessions.push(session)),
      countUnanswered: () => Promise.resolve(unanswered),
    } as unknown as PlanConversationRepository,
    {} as PlanPublishingService,
    {
      enqueuePlanTurn: (planId: string) => Promise.resolve(void turns.push(planId)),
    } as unknown as RunQueueService,
  ).onModuleInit();
  return { end: (event: RunFinishedEvent) => onFinished(event), messages, turns, sessions };
};

describe("PlanRunListener: a planner turn's end", () => {
  test.each([
    ['no text', ''],
    ['no result', null],
  ])(
    'Given a turn that ended well with %s, when it ends, then its messages are given back, the human is asked to write again and no turn is queued by itself',
    async (_, summary) => {
      const { end, messages, turns, sessions } = conversationWith(0);

      await end(turnEnded(summary));

      expect(messages.map(({ role, content }) => ({ role, content }))).toEqual([
        {
          role: 'system',
          content: 'The planner did not answer (succeeded). Send a message to try again.',
        },
      ]);
      expect({ turns, sessions }).toEqual({ turns: [], sessions: ['session-1'] });
    },
  );

  test('Given a turn that answered, when the human wrote meanwhile, then one more turn is queued; with nothing written, none', async () => {
    const written = conversationWith(1);
    const silent = conversationWith(0);

    await written.end(turnEnded('Here is the plan'));
    await silent.end(turnEnded('Here is the plan'));

    expect({ written: written.turns, silent: silent.turns }).toEqual({
      written: ['plan-1'],
      silent: [],
    });
  });
});
