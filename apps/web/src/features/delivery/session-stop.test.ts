import { describe, expect, test } from 'vitest';
import { askedStop, failedStop } from '@/mocks/fixtures/delivery';
import { FIX_PAGE_NAMES, FIX_PATHS, MARKS_DONE, stopKindOf } from './session-stop';

// What a human action is on Work (D159): an agent's ask, a stopped session's questions to answer or
// answered, or a failure to fix — and whether Mark as done is offered.
describe('stopKindOf (D159)', () => {
  test('Given items with no stop, questions open, questions all answered and a failure, when their kind is read, then each is its own, and only open questions offer no Mark as done', () => {
    const asked = askedStop('ha-1');
    const answered = askedStop('ha-2');
    answered.questions.forEach((question) => {
      question.answer = 'Done';
      question.answeredAt = '2026-11-21T10:00:00.000Z';
    });

    const kinds = [
      { stop: null },
      { stop: asked },
      { stop: answered },
      { stop: failedStop('ha-3') },
    ].map((action) => stopKindOf(action));

    expect(kinds).toEqual(['none', 'asked', 'answered', 'failed']);
    expect(kinds.map((kind) => MARKS_DONE[kind])).toEqual([true, false, true, true]);
  });
});

describe('FIX_PATHS and FIX_PAGE_NAMES (D182)', () => {
  test('Given each page of Settings a failure is fixed on, when its link is read, then it goes to that page and says its name: MCP servers given that did not load to Settings › Connectors', () => {
    expect(FIX_PATHS).toEqual({
      harness: '/settings/harness',
      runner: '/settings/runner',
      connectors: '/settings/connectors',
    });
    expect(FIX_PAGE_NAMES.connectors).toBe('stop.fixConnectors');
  });
});
