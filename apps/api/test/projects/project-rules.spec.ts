import { describe, expect, test } from 'vitest';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { IntegratedConnectorRef, ProjectListing } from '../../src/projects/projects.interface';
import type { TriageScheduleRecord } from '../../src/triage-schedules/triage-schedules.interface';
import type { UpdateProjectBody } from '../../src/projects/projects.types';
import { ProjectRulesUtils } from '../../src/projects/utils/project-rules.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { updateProjectBodySchema } from '../../src/projects/projects.validators';
import { connectionOf, documentationOf, projectRecord } from './project-fixtures';

// The rules of a project's change, built with `new`: `ProjectRulesUtils` (a connector in a role it
// does not fill, an id of no connector, a triage on without logs, a project not present enabled —
// each refused, and what passes); `ScheduleUtils` (a triage off or every N hours, when it runs
// next, how far back it reads); `ProjectMapper.toView` (the Tickets with its filter and site, the
// triage every N hours and the one active); and the Documentation's two pages, https or nothing.
const schedule = new ScheduleUtils();
const rules = new ProjectRulesUtils(schedule);
const mapper = new ProjectMapper(schedule, new TriageScheduleMapper());

// The triage schedule of the member asking (D39), off.
const TRIAGE_OFF: TriageScheduleRecord = {
  id: 'schedule-triage',
  enabled: false,
  intervalHours: 4,
  maxWindowHours: 48,
  nextRunAt: null,
};

const listing = (change: Partial<ProjectListing> = {}): ProjectListing => ({
  ...projectRecord('checkout'),
  configurations: [],
  triageSchedule: TRIAGE_OFF,
  lastTriageAt: null,
  activeTriage: null,
  openTickets: 0,
  openHumanActions: 0,
  ...change,
});

const CONNECTORS: IntegratedConnectorRef[] = [
  { id: 'jira', name: 'Jira', roles: ['tickets'] },
  { id: 'atlassian', name: 'Atlassian', roles: ['documentation'] },
  { id: 'datadog', name: 'Datadog', roles: ['logs'] },
  { id: 'sentry', name: 'Sentry', roles: [] },
];

const refusalOf = (input: UpdateProjectBody, project = listing()) =>
  rules.changeRefusal(
    rules.factsOf({
      project,
      input,
      connections: mapper.toConnectionWrites(
        input.connectors,
        input.connectors?.tickets?.projectKey ?? null,
      ),
      connectors: CONNECTORS,
    }),
  );

describe('ProjectRulesUtils: what a change of a project may do', () => {
  test('Given a connector for each role it fills, and a triage with logs, when the project is changed, then nothing refuses it', () => {
    expect(
      refusalOf({
        enabled: true,
        connectors: {
          tickets: { connectorId: 'jira', projectKey: 'PAYX', label: null },
          documentation: { connectorId: 'atlassian', adrLocation: null, domainLocation: null },
          logs: { connectorId: 'datadog' },
        },
        triage: { everyHours: 4 },
      }),
    ).toBeNull();
  });

  test('Given a connector in a role it does not fill, or a custom MCP server in a role, when the project is changed, then it is refused by name', () => {
    expect(refusalOf({ connectors: { logs: { connectorId: 'atlassian' } } })?.message).toBe(
      'Atlassian cannot be the logs of a project: choose a connector integrated for logs',
    );
    expect(
      refusalOf({
        connectors: {
          documentation: { connectorId: 'sentry', adrLocation: null, domainLocation: null },
        },
      })?.code,
    ).toBe('CONNECTOR_DOES_NOT_FILL_ROLE');
  });

  test('Given an id of no connector, when the project is changed, then it is refused as not found', () => {
    expect(refusalOf({ connectors: { logs: { connectorId: 'gone' } } })?.code).toBe(
      'CONNECTOR_NOT_FOUND',
    );
  });

  test('Given a project without logs, when its triage is turned on, then it is refused; with logs chosen in the same change, it is not', () => {
    expect(refusalOf({ triage: { everyHours: 4 } })?.code).toBe('TRIAGE_NEEDS_LOGS');
    expect(
      refusalOf({ triage: { everyHours: 4 }, connectors: { logs: { connectorId: 'datadog' } } }),
    ).toBeNull();
  });

  test('Given a triage on, when its logs are removed without turning it off, then it is refused; turned off too, it is not', () => {
    const on = listing({
      connectors: { tickets: null, documentation: null, logs: connectionOf('logs', 'datadog') },
      triageSchedule: { ...TRIAGE_OFF, enabled: true },
    });

    expect(refusalOf({ connectors: { logs: null } }, on)?.code).toBe('TRIAGE_NEEDS_LOGS');
    expect(refusalOf({ connectors: { logs: null }, triage: { everyHours: null } }, on)).toBeNull();
  });

  test('Given a project no longer in the folder, when it is enabled, then it is refused', () => {
    expect(refusalOf({ enabled: true }, listing({ present: false }))?.code).toBe('PROJECT_MISSING');
  });
});

describe('ScheduleUtils: a member’s triage is off or every N hours', () => {
  const now = new Date('2026-10-03T10:00:00Z');
  const lastRunAt = new Date('2026-10-03T08:00:00Z');

  test('Given a triage off, when it is set to every 6 hours, then it is on and runs now', () => {
    expect(schedule.triageChange({ current: TRIAGE_OFF, lastRunAt, everyHours: 6, now })).toEqual({
      enabled: true,
      intervalHours: 6,
      maxWindowHours: 48,
      nextRunAt: now,
    });
  });

  test('Given a triage on, when its interval changes, then it runs one interval after the project’s last triage', () => {
    expect(
      schedule.triageChange({
        current: { ...TRIAGE_OFF, enabled: true, intervalHours: 6 },
        lastRunAt,
        everyHours: 4,
        now,
      }),
    ).toEqual({
      enabled: true,
      intervalHours: 4,
      maxWindowHours: 48,
      nextRunAt: new Date('2026-10-03T12:00:00Z'),
    });
  });

  test('Given a triage on, when it is turned off, then it never runs next, and keeps its interval', () => {
    expect(
      schedule.triageChange({
        current: { ...TRIAGE_OFF, enabled: true, intervalHours: 6 },
        lastRunAt,
        everyHours: null,
        now,
      }),
    ).toEqual({ enabled: false, intervalHours: 6, maxWindowHours: 48, nextRunAt: null });
  });

  test('Given a member with no schedule yet, when they turn it on, then it is on and runs now; turned off, it keeps the default interval', () => {
    expect(
      schedule.triageChangeOf({ current: null, lastRunAt, asked: { everyHours: 2 }, now }),
    ).toEqual({ enabled: true, intervalHours: 2, maxWindowHours: 24, nextRunAt: now });
    expect(
      schedule.triageChangeOf({ current: null, lastRunAt, asked: { everyHours: null }, now }),
    ).toEqual({ enabled: false, intervalHours: 4, maxWindowHours: 24, nextRunAt: null });
  });

  test('Given a member’s triage, when its window is set, on or off, then it is how far back it reads; left out, it stays as it was; with no schedule, 24 hours', () => {
    expect(
      schedule.triageChangeOf({
        current: TRIAGE_OFF,
        lastRunAt,
        asked: { everyHours: null, maxWindowHours: 4 },
        now,
      }),
    ).toEqual({ enabled: false, intervalHours: 4, maxWindowHours: 4, nextRunAt: null });
    expect(
      schedule.triageChangeOf({ current: TRIAGE_OFF, lastRunAt, asked: { everyHours: 6 }, now })
        ?.maxWindowHours,
    ).toBe(48);
    expect(schedule.windowOf(null)).toBe(24);
    expect(schedule.windowOf(TRIAGE_OFF)).toBe(48);
  });

  test('Given a change that does not ask for the triage, when it is read, then the triage does not change', () => {
    expect(
      schedule.triageChangeOf({ current: TRIAGE_OFF, lastRunAt, asked: undefined, now }),
    ).toBeUndefined();
  });
});

describe('ProjectMapper.toView', () => {
  test('Given a triage queued by hand, then running, when the project is shown, then its triage says who started it and since when', () => {
    const view = mapper.toView(
      listing({
        activeTriage: {
          runId: 'run-7',
          trigger: 'manual',
          status: 'running',
          since: new Date('2026-10-05T10:42:00Z'),
        },
      }),
      { ticketsSite: null, ticketUrlTemplate: null },
    );

    expect(view.triage.active).toEqual({
      runId: 'run-7',
      trigger: 'manual',
      status: 'running',
      since: '2026-10-05T10:42:00.000Z',
    });
  });

  test('Given a project with its Tickets and an automatic triage, when it is shown, then its filter, its site and its triage every N hours are there', () => {
    const view = mapper.toView(
      listing({
        connectors: {
          tickets: {
            ...connectionOf('tickets', 'jira', { tracker: 'jira' }),
            projectKey: 'PAYX',
            label: 'checkout',
          },
          documentation: null,
          logs: connectionOf('logs', 'datadog'),
        },
        triageSchedule: { ...TRIAGE_OFF, enabled: true, intervalHours: 6 },
        lastTriageAt: new Date('2026-10-03T08:00:00Z'),
      }),
      {
        ticketsSite: 'https://acme.atlassian.net',
        ticketUrlTemplate: {
          template: 'https://acme.atlassian.net/browse/{key}',
          keyPattern: null,
        },
      },
    );

    expect(view.connectors).toEqual({
      tickets: {
        connectorId: 'connector-jira',
        connectorKey: 'jira',
        name: 'jira',
        tracker: 'jira',
        siteUrl: 'https://acme.atlassian.net',
        ticketUrlTemplate: {
          template: 'https://acme.atlassian.net/browse/{key}',
          keyPattern: null,
        },
        projectKey: 'PAYX',
        label: 'checkout',
      },
      documentation: null,
      logs: { connectorId: 'connector-datadog', connectorKey: 'datadog', name: 'datadog' },
    });
    expect(view.triage).toEqual({
      everyHours: 6,
      maxWindowHours: 48,
      nextRunAt: null,
      lastRunAt: '2026-10-03T08:00:00.000Z',
      active: null,
    });
    expect(view.followComments).toBe(true);
  });
});

const ADRS = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/43/Decisions';
const DOMAIN = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/44/Domain+model';

describe("A member's triage window in the body", () => {
  test.each([1, 4, 12, 24, 48])(
    'Given %i hours, when the body is read, then it is taken',
    (hours) => {
      expect(
        updateProjectBodySchema.parse({ triage: { everyHours: null, maxWindowHours: hours } })
          .triage,
      ).toEqual({ everyHours: null, maxWindowHours: hours });
    },
  );

  test.each([0, 6, 72, 24.5])(
    'Given %d hours, which the select does not offer, when the body is read, then it is refused',
    (hours) => {
      expect(
        updateProjectBodySchema.safeParse({ triage: { everyHours: 4, maxWindowHours: hours } })
          .success,
      ).toBe(false);
    },
  );

  test('Given a triage asked without a window, when the body is read, then the window is left as it is', () => {
    expect(updateProjectBodySchema.parse({ triage: { everyHours: 4 } }).triage).toEqual({
      everyHours: 4,
    });
  });
});

describe('A project’s Documentation and its two pages', () => {
  test('Given a Documentation with its ADRs’ index and its domain model, when the body is read and written, then the Documentation stores both, and no other role a page', () => {
    const body = updateProjectBodySchema.parse({
      connectors: {
        tickets: { connectorId: 'jira', projectKey: 'PAYX', label: null },
        documentation: { connectorId: 'atlassian', adrLocation: ADRS, domainLocation: DOMAIN },
        logs: null,
      },
    });

    expect(mapper.toConnectionWrites(body.connectors, 'PAYX')).toEqual([
      {
        role: 'tickets',
        connectorId: 'jira',
        projectKey: 'PAYX',
        label: null,
        adrLocation: null,
        domainLocation: null,
      },
      {
        role: 'documentation',
        connectorId: 'atlassian',
        projectKey: null,
        label: null,
        adrLocation: ADRS,
        domainLocation: DOMAIN,
      },
      {
        role: 'logs',
        connectorId: null,
        projectKey: null,
        label: null,
        adrLocation: null,
        domainLocation: null,
      },
    ]);
  });

  test.each([
    ['an ADRs’ index that is not a URL', { adrLocation: '43', domainLocation: null }],
    ['a domain model that is not a URL', { adrLocation: null, domainLocation: 'Domain model' }],
    ['no page said', {}],
  ])('Given %s, when the body is read, then it is refused: an empty page is null', (_, pages) => {
    expect(
      updateProjectBodySchema.safeParse({
        connectors: { documentation: { connectorId: 'atlassian', ...pages } },
      }).success,
    ).toBe(false);
  });

  test.each([
    [
      'a javascript: page',
      { adrLocation: 'javascript:alert(document.cookie)', domainLocation: null },
    ],
    [
      'a plain http page',
      { adrLocation: null, domainLocation: 'http://acme.atlassian.net/wiki/x' },
    ],
    ['a file: page', { adrLocation: 'file:///etc/passwd', domainLocation: null }],
  ])('Given %s, when the body is read, then it is refused: a page is an https URL', (_, pages) => {
    expect(
      updateProjectBodySchema.safeParse({
        connectors: { documentation: { connectorId: 'atlassian', ...pages } },
      }).error?.issues[0]?.message,
    ).toBe('an https URL');
  });

  test('Given both pages on https, when the body is read, then they pass as written', () => {
    expect(
      updateProjectBodySchema.parse({
        connectors: {
          documentation: { connectorId: 'atlassian', adrLocation: ADRS, domainLocation: DOMAIN },
        },
      }).connectors?.documentation,
    ).toEqual({ connectorId: 'atlassian', adrLocation: ADRS, domainLocation: DOMAIN });
  });

  test('Given a project whose Documentation names its pages, when it is shown, then the view names them', () => {
    const view = mapper.toView(
      listing({
        connectors: {
          tickets: null,
          documentation: documentationOf({ adrLocation: ADRS }),
          logs: null,
        },
      }),
      { ticketsSite: null, ticketUrlTemplate: null },
    );

    expect(view.connectors.documentation).toEqual({
      connectorId: 'connector-atlassian',
      connectorKey: 'atlassian',
      name: 'atlassian',
      adrLocation: ADRS,
      domainLocation: null,
    });
  });
});
