import { describe, expect, test } from 'vitest';
import { ADA, BEA } from '@/mocks/fixtures/members';
import { DATADOG_LOGS, JIRA_TICKETS, projectView } from '@/mocks/fixtures/workspace';
import {
  bugsLineOf,
  removalOf,
  selectedTriageOf,
  startedAtOf,
  startRepositoriesOf,
  triageFactsOf,
  triageLineOf,
} from './past-triages';
import {
  chosenScheduleOf,
  scheduleBodyOf,
  scheduleChoicesOf,
  shownScheduleOf,
  TRIAGE_WINDOWS,
  windowBodyOf,
} from './schedule-form';
import { readableProjectsOf, triageNowOf, triageProjectsOf } from './triage-projects';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// What the Triage page decides outside its components: the projects listed and their Now, a row's
// schedule choices and what it sends (D60), and of the triages run, Delete (D69), the one shown,
// the bugs' line, where a bug starts and the facts.

// A project's triage, as the API answers it with the project.
type TriageView = ProjectView['triage'];

const NOW = '2026-10-06T10:42:00.000Z';

// A project's triage: off by default, reading 24 hours back, none running.
const triageOf = ({
  everyHours = null,
  maxWindowHours = 24,
  active = null,
}: Partial<TriageView> = {}): TriageView => ({
  everyHours,
  maxWindowHours,
  nextRunAt: null,
  lastRunAt: null,
  active,
});

// A project whose errors Datadog reads, with the triage given.
const withLogs = (triage: TriageView = triageOf(), id = 'project-checkout'): ProjectView =>
  projectView({
    id,
    connectors: { tickets: JIRA_TICKETS, documentation: null, logs: DATADOG_LOGS },
    triage,
  });

// A triage of the checkout that succeeded, with the bugs given.
const triageRun = ({
  id = 'run-1',
  owner = ADA,
  projectId = 'project-checkout',
  projectName = 'acme-loan-checkout-web',
  status = 'succeeded',
  startedAt = '2026-10-06T08:00:05.000Z',
  bugs = ['PAYX-1998', 'PAYX-1999'],
}: Partial<TriageRunView> = {}): TriageRunView => ({
  id,
  owner,
  projectId,
  projectName,
  trigger: 'schedule',
  status,
  blockedReason: null,
  queuedAt: '2026-10-06T08:00:00.000Z',
  startedAt,
  finishedAt: '2026-10-06T08:06:05.000Z',
  durationMs: 360_000,
  costUsd: 0.41,
  bugs,
});

describe('the projects of the page', () => {
  test('Given enabled and disabled projects, with and without logs, when the page lists them, then every enabled one is, and New triage offers only those with logs', () => {
    const checkout = withLogs();
    const off = projectView({ id: 'off', enabled: false });
    const noLogs = projectView({ id: 'no-logs' });

    expect(triageProjectsOf([checkout, off, noLogs])).toEqual([checkout, noLogs]);
    expect(readableProjectsOf([checkout, off, noLogs])).toEqual([checkout]);
  });

  test('Given a project without logs, one idle, one with a triage queued and one with a triage running, when their Now is read, then it says so — queued never said running', () => {
    const running = withLogs(
      triageOf({ active: { runId: 'run-7', trigger: 'manual', status: 'running', since: NOW } }),
    );
    const queued = withLogs(
      triageOf({ active: { runId: 'run-8', trigger: 'manual', status: 'queued', since: NOW } }),
    );

    expect(triageNowOf(projectView())).toEqual({ kind: 'noLogs' });
    expect(triageNowOf(withLogs())).toEqual({ kind: 'idle' });
    expect(triageNowOf(running)).toEqual({ kind: 'running', runId: 'run-7', since: NOW });
    expect(triageNowOf(queued)).toEqual({ kind: 'queued', runId: 'run-8', since: NOW });
  });
});

describe('the schedule of a row', () => {
  test('Given a schedule off, when its choices are read, then they are Off and the intervals offered, the API’s default first', () => {
    expect(scheduleChoicesOf(withLogs()).map((choice) => choice.value)).toEqual([
      'off',
      '4',
      '12',
      '24',
    ]);
  });

  test('Given a schedule set before to every 6 hours, when its choices are read, then 6 hours is among them, in order, and chosen', () => {
    const six = withLogs(triageOf({ everyHours: 6 }));

    expect(scheduleChoicesOf(six).map((choice) => choice.value)).toEqual([
      'off',
      '4',
      '6',
      '12',
      '24',
    ]);
    expect(shownScheduleOf(six, undefined)).toBe('6');
  });

  test('Given a choice being saved, when the toggle is drawn, then it shows that choice until it is saved; none saving, the project’s', () => {
    const off = withLogs();

    expect(shownScheduleOf(off, { triage: { everyHours: 12, maxWindowHours: 24 } })).toBe('12');
    expect(shownScheduleOf(off, { enabled: true })).toBe('off');
    expect(shownScheduleOf(off, undefined)).toBe('off');
  });

  test('Given the toggle’s answer, when it is read, then a choice is found, and the empty answer of a pressed item names none', () => {
    expect(chosenScheduleOf(withLogs(), '12')?.hours).toBe(12);
    expect(chosenScheduleOf(withLogs(), 'off')?.hours).toBeNull();
    expect(chosenScheduleOf(withLogs(), '')).toBeNull();
  });

  test('Given a schedule chosen, when it is sent, then the triage alone is, with the window it had (D60)', () => {
    const fourBack = withLogs(triageOf({ maxWindowHours: 4 }));

    expect(scheduleBodyOf(fourBack, 12)).toEqual({ triage: { everyHours: 12, maxWindowHours: 4 } });
    expect(scheduleBodyOf(fourBack, null)).toEqual({
      triage: { everyHours: null, maxWindowHours: 4 },
    });
  });

  test('Given a window chosen, when it is sent, then the triage alone is, its schedule kept; one the API does not offer is refused', () => {
    expect(TRIAGE_WINDOWS).toEqual([1, 4, 12, 24, 48]);
    expect(windowBodyOf(withLogs(triageOf({ everyHours: 6 })), '48')).toEqual({
      ok: true,
      body: { triage: { everyHours: 6, maxWindowHours: 48 } },
    });
    expect(windowBodyOf(withLogs(), '6')).toEqual({
      ok: false,
      invalid: new Set(['maxWindowHours']),
    });
  });
});

describe('the triages run', () => {
  test.each([
    ['queued', 'whileActive'],
    ['running', 'whileActive'],
    ['succeeded', 'allowed'],
    ['failed', 'allowed'],
    ['cancelled', 'allowed'],
  ] as const)('Given a triage %s, when Delete is asked, then it is %s', (status, removal) => {
    expect(removalOf(triageRun({ status }), true)).toBe(removal);
  });

  test('Given a colleague’s triage that ended, when Delete is asked, then it is not theirs to delete (D69)', () => {
    expect(removalOf(triageRun(), false)).toBe('notYours');
  });

  test('Given a triage queued and one started, when its time is read, then it is its start, else its queueing', () => {
    expect(startedAtOf(triageRun({ startedAt: null }))).toBe('2026-10-06T08:00:00.000Z');
    expect(startedAtOf(triageRun())).toBe('2026-10-06T08:00:05.000Z');
  });

  test('Given the triages read, when one is chosen in the URL, then it is shown; none chosen, or one not read, the newest; none read, none', () => {
    const newest = triageRun({ id: 'run-2' });
    const older = triageRun();

    expect(selectedTriageOf('run-1', [newest, older])).toBe(older);
    expect(selectedTriageOf(null, [newest, older])).toBe(newest);
    expect(selectedTriageOf('run-9', [newest, older])).toBe(newest);
    expect(selectedTriageOf('run-1', undefined)).toBeNull();
  });

  test.each([
    ['queued', [], 'Now · queued'],
    ['running', [], 'Now · running'],
    ['succeeded', ['PAYX-1'], ' · 1 bug filed'],
    ['succeeded', ['PAYX-1', 'PAYX-2'], ' · 2 bugs filed'],
    ['succeeded', [], ' · nothing new'],
    ['failed', [], ' · failed'],
    ['cancelled', [], ' · cancelled'],
  ] as const)(
    'Given a triage %s that filed %j, when its row is read, then it ends with “%s”',
    (status, bugs, line) => {
      expect(triageLineOf(triageRun({ status, bugs: Array.from(bugs) }))).toMatch(
        new RegExp(`${line}$`),
      );
    },
  );

  test('Given its project’s tracker known, unknown, and no bug, when the bugs’ heading is read, then it says where they are when it can', () => {
    const projects = [withLogs()];

    expect(bugsLineOf(triageRun(), projects)).toBe('2 bugs filed in Jira');
    expect(bugsLineOf(triageRun(), undefined)).toBe('2 bugs filed');
    expect(bugsLineOf(triageRun({ bugs: [] }), projects)).toBe('No bug filed');
  });

  test('Given a triage queued, then running, when the bugs’ heading is read, then it says none filed yet, or what it filed so far — never that it filed none', () => {
    const projects = [withLogs()];

    expect(bugsLineOf(triageRun({ status: 'queued', bugs: [] }), projects)).toBe(
      'No bug filed yet',
    );
    expect(bugsLineOf(triageRun({ status: 'running', bugs: [] }), undefined)).toBe(
      'No bug filed yet',
    );
    expect(bugsLineOf(triageRun({ status: 'running' }), projects)).toBe(
      '2 bugs filed in Jira so far',
    );
    expect(bugsLineOf(triageRun({ status: 'failed', bugs: [] }), projects)).toBe('No bug filed');
  });

  test('Given a triage of a project, and one whose project is gone, when a bug starts, then it starts in that project, or not at all', () => {
    expect(startRepositoriesOf(triageRun())).toEqual([
      { id: 'project-checkout', name: 'acme-loan-checkout-web', read: true, codeHost: null },
    ]);
    expect(startRepositoriesOf(triageRun({ projectId: null, projectName: null }))).toEqual([]);
  });

  test('Given the member’s triage and a colleague’s, when their facts are read, then the colleague’s names its owner first', () => {
    expect(triageFactsOf(triageRun(), true).map((fact) => fact.label)).toEqual([
      'Status',
      'Time',
      'Cost',
    ]);
    expect(triageFactsOf(triageRun({ owner: BEA }), false).at(0)).toEqual({
      label: 'Owner',
      value: BEA.name,
    });
  });
});
