import { describe, expect, test } from 'vitest';
import { dollar } from '@tillerly/ui/lib/format/format';
import { ADA, BEA } from '@/mocks/fixtures/members';
import { runDetail } from '@/mocks/fixtures/runs';
import {
  filterCountOf,
  filteredLines,
  logFilterOf,
  oneLogFilterOf,
  withLogFilter,
} from './log-filter';
import { crumbsOf } from './run-crumbs';
import { ownerFactsOf, runFactsOf, runRowLineOf, triggerOf } from './run-facts';
import { runScopeOf } from './run-scope';
import { runGlyphOf } from './run-status';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// What the run page decides: the sessions beside one (its plan, else its ticket, else its project's
// triages, else none), the breadcrumb (a subject it has none of left out), the log's filter and its
// URL, the facts (the cost so far), the owner, a row's line in the sidebar and the glyph.
type Scoped = Parameters<typeof runScopeOf>[0];

// What a session's scope and breadcrumb read of it: a resolver's on a project, no plan, no ticket,
// unless told otherwise.
const scoped = ({
  actorType = 'resolver',
  planId = null,
  planTitle = null,
  targetTicketKey = null,
  followUpTicketKey = null,
  ticketKeys = [],
  projectId = 'p',
  projectName = 'checkout',
}: Partial<Scoped> = {}): Scoped => ({
  actorType,
  planId,
  planTitle,
  targetTicketKey,
  followUpTicketKey,
  ticketKeys,
  projectId,
  projectName,
});

describe('the sessions beside one', () => {
  test('Given a session of a plan, of a ticket, a triage, and of none, when its scope is read, then its plan first, else its ticket, else the project’s triages, else none', () => {
    expect(
      runScopeOf(scoped({ planId: 'plan-7', planTitle: 'Refunds', targetTicketKey: 'PAYX-1' })),
    ).toEqual({ kind: 'plan', name: 'Refunds', query: { planId: 'plan-7' } });
    expect(runScopeOf(scoped({ followUpTicketKey: 'PAYX-2', ticketKeys: ['PAYX-3'] }))).toEqual({
      kind: 'ticket',
      name: 'PAYX-2',
      query: { ticketKey: 'PAYX-2' },
    });
    expect(runScopeOf(scoped({ ticketKeys: ['PAYX-3'] }))?.query).toEqual({
      ticketKey: 'PAYX-3',
    });
    expect(runScopeOf(scoped({ actorType: 'triage' }))).toEqual({
      kind: 'triages',
      name: 'checkout',
      query: { projectId: 'p', actorType: 'triage' },
    });
    expect(runScopeOf(scoped())).toBeNull();
  });
});

describe('the breadcrumb of a session', () => {
  test('Given a resolver’s session on a ticket, a publisher’s of a plan, and a triage, when its crumbs are read, then the page its work is on, then its ticket, its plan linked, or its project', () => {
    expect(crumbsOf(scoped({ targetTicketKey: 'PAYX-1' }))).toEqual([
      { label: 'Builder', to: '/builder' },
      { label: 'PAYX-1', to: null },
    ]);
    expect(
      crumbsOf(scoped({ actorType: 'publisher', planId: 'plan-7', planTitle: 'Refunds' })),
    ).toEqual([
      { label: 'Plans', to: '/plans' },
      { label: 'Refunds', to: '/plans/plan-7' },
    ]);
    expect(crumbsOf(scoped({ actorType: 'triage' }))).toEqual([
      { label: 'Triage', to: '/triage' },
      { label: 'checkout', to: null },
    ]);
    // A resolver that holds no ticket yet is no Builder ticket's: its work is on Work (D218).
    expect(crumbsOf(scoped({ projectName: null }))).toEqual([{ label: 'Work', to: '/work' }]);
  });
});

describe('the filter of the log', () => {
  const lines = [
    { kind: 'text' as const },
    { kind: 'tool' as const },
    { kind: 'tool_error' as const },
    { kind: 'stderr' as const },
  ];

  test('Given lines of every kind, when a filter is chosen, then the tool calls, the failures — a tool’s error and the harness’s —, or every line', () => {
    expect(filteredLines(lines, 'tools')).toEqual([{ kind: 'tool' }]);
    expect(filterCountOf(lines, 'failures')).toBe(2);
    expect(filteredLines(lines, 'all')).toHaveLength(4);
  });

  test('Given the URL, when the filter is read and changed, then an unknown value is all, all leaves the URL, and pressing the one on keeps it', () => {
    expect(logFilterOf(new URLSearchParams('lines=nothing'))).toBe('all');
    expect(withLogFilter(new URLSearchParams('lines=tools&x=1'), 'all').toString()).toBe('x=1');
    expect(oneLogFilterOf('', 'failures')).toBe('failures');
  });
});

describe('the facts of a session', () => {
  test('Given a running session, when its facts are read, then its cost is the cost so far; ended, its cost', () => {
    const labels = (run: Parameters<typeof runFactsOf>[0]) =>
      runFactsOf(run, true).map((fact) => fact.label);
    expect(labels(runDetail('run-1', 'running'))).toContain('Cost so far');
    expect(labels(runDetail('run-1', 'succeeded'))).toContain('Cost');
  });

  test('Given a session its owner started and one of the schedule, when its trigger is said, then Started by you on the viewer’s own, by the owner’s name on a colleague’s, else Automatic', () => {
    const started = runDetail('run-1', 'queued');
    const scheduled = runDetail('run-2', 'queued');
    scheduled.trigger = 'schedule';

    expect(triggerOf(started, true)).toBe('Started by you');
    expect(triggerOf(started, false)).toBe('Started by Ada');
    expect(triggerOf(scheduled, true)).toBe('Automatic');
  });

  test('Given a colleague’s session and the viewer’s own, when the owner is said, then the colleague is named, the viewer not', () => {
    expect(ownerFactsOf(BEA, false)).toEqual([{ label: 'Owner', value: 'Bea' }]);
    expect(ownerFactsOf(ADA, true)).toEqual([]);
  });

  test('Given an active session and one that ended, when its row is read, then its status, else its cost and when', () => {
    const row = (fields: Pick<RunView, 'status' | 'costUsd' | 'finishedAt' | 'queuedAt'>) =>
      runRowLineOf(fields);
    expect(
      row({ status: 'queued', costUsd: null, finishedAt: null, queuedAt: '2026-10-01T12:00:00Z' }),
    ).toBe('Queued');
    expect(
      row({
        status: 'succeeded',
        costUsd: 3.1,
        finishedAt: '2026-10-01T12:00:00Z',
        queuedAt: '2026-10-01T11:00:00Z',
      }),
    ).toContain(dollar(3.1));
  });

  test('Given a queued session that waits for the member, when its glyph is read, then the dot of what needs them; running, the turning ring', () => {
    expect(runGlyphOf({ status: 'queued', blocked: true })).toBe('needs-you');
    expect(runGlyphOf({ status: 'queued', blocked: false })).toBe('waiting');
    expect(runGlyphOf({ status: 'running', blocked: true })).toBe('running');
  });
});
