import { describe, expect, test } from 'vitest';
import { builderTicket } from '@/mocks/fixtures/builder';
import { runDetail } from '@/mocks/fixtures/runs';
import {
  checksOf,
  runFactsOf,
  shortCommit,
  stepFactsOf,
  stepStateOf,
  ticketPlaceOf,
} from './ticket-facts';

// Proves the facts of a Builder ticket's page: the header's line after the key, a Step's state in
// words and its facts, a session's on the Run tab, and the checks of its head commit with a short
// commit.
describe('ticketPlaceOf', () => {
  test('Given an active ticket, when its header names it after its key, then its repository', () => {
    expect(ticketPlaceOf(builderTicket())).toBe('acme-loan-checkout-web');
  });

  test('Given a merged ticket, when its header names it, then how its flow ended follows', () => {
    expect(ticketPlaceOf(builderTicket({ status: 'done' }))).toBe('acme-loan-checkout-web · Done');
  });
});

describe('stepStateOf', () => {
  test('Given a Step whose session waits to start, when its state is said, then Queued, with the reason it cannot start when it has one (D219)', () => {
    const offline = 'Your machine is offline: open Tillerly Desktop on it';
    expect(stepStateOf({ state: 'queued', blockedReason: offline })).toBe(`Queued — ${offline}`);
    expect(stepStateOf({ state: 'queued', blockedReason: null })).toBe('Queued');
    expect(stepStateOf({ state: 'running', blockedReason: null })).toBe('In progress');
  });
});

describe('stepFactsOf', () => {
  test('Given a Step not reached, when its facts are listed, then its state and attempt, and a dash for what it has not', () => {
    const qa = {
      step: 'qa',
      state: 'pending',
      blockedReason: null,
      attempt: 0,
      detail: {},
      startedAt: null,
      finishedAt: null,
    } as const;

    expect(stepFactsOf(qa).map((fact) => [fact.label, fact.value])).toEqual([
      ['facts.state', 'Not reached'],
      ['facts.attempt', '0'],
      ['facts.started', '—'],
      ['facts.finished', '—'],
      ['facts.commit', '—'],
    ]);
  });
});

describe('runFactsOf', () => {
  test('Given a running session with no sandbox reported, when the Run tab lists it, then its agent, status, model, start, cost and a dash for its sandbox', () => {
    const facts = runFactsOf(runDetail('run-1', 'running'));

    expect(facts.map((fact) => fact.label)).toEqual([
      'detail.run.agent',
      'detail.run.status',
      'detail.run.model',
      'detail.run.started',
      'detail.run.cost',
      'detail.run.sandbox',
    ]);
    expect(facts.map((fact) => fact.value)).toEqual(
      expect.arrayContaining(['Resolver 1', 'Running', 'claude-opus-4-6', '$8.11', '—']),
    );
  });
});

describe('checksOf and shortCommit', () => {
  test('Given a ticket, when its checks are listed, then its build then QA, each a commit as a code host shows it', () => {
    expect(checksOf(builderTicket()).map((check) => [check.view.step, check.label])).toEqual([
      ['ci', 'detail.checks.ci'],
      ['qa', 'detail.checks.qa'],
    ]);
    expect(shortCommit('a1b2c3d4e5f6')).toBe('a1b2c3d');
    expect(shortCommit(undefined)).toBeNull();
  });
});
