import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { JobTenantUtils } from '../../src/connection/utils/job-tenant.utils';
import { AppWordsUtils } from '../../src/runner-app/utils/app-words.utils';
// Whose work a session and a notification are, as the Runner says it (D175): the tenants of the
// sessions after their tickets, each once, in the app's words; a notification's title naming its
// tenant; a job's tenant after its run in the Runner's log; and none said by an API that names no
// tenant.

const words = new AppWordsUtils(new OptionalUtils());
const ACME = { id: 'tenant-acme', name: 'Acme' };
const WORK = 'https://tillerly.acme.example/work';

describe('Whose work a session and a notification are, as the Runner says it (D175)', () => {
  test('Given sessions of two tenants, when the app says them, then their tenants follow their tickets, each once', () => {
    expect(
      words.sessionsLine([
        { runId: 'run-1', tickets: ['ACME-143'], tenant: 'Acme' },
        { runId: 'run-2', tickets: [], tenant: 'Personal' },
        { runId: 'run-3', tickets: ['ACME-150'], tenant: 'Acme' },
      ]),
    ).toBe('3 sessions: ACME-143, ACME-150 · Acme, Personal');
  });

  test('Given sessions of an API that names no tenant, when the app says them, then no tenant is said', () => {
    expect(words.sessionsLine([{ runId: 'run-1', tickets: ['ACME-143'], tenant: null }])).toBe(
      '1 session: ACME-143',
    );
  });

  test('Given a notification naming its tenant, when the system shows it, then its title says whose work it is; one of an API that names no tenant says none', () => {
    expect(
      words.notificationOf({
        kind: 'human_action',
        ticketKey: 'ACME-143',
        title: null,
        link: WORK,
        count: null,
        tenant: ACME,
      }).title,
    ).toBe('ACME-143 needs you · Acme');
    expect(
      words.notificationOf({
        kind: 'human_action',
        ticketKey: 'ACME-143',
        title: null,
        link: WORK,
        count: null,
        tenant: null,
      }).title,
    ).toBe('ACME-143 needs you');
  });

  test("Given a job naming its tenant, when the Runner logs it, then the tenant's name follows its run; a job of an API that names no tenant names none", () => {
    const tenants = new JobTenantUtils();

    expect(tenants.ofJob(ACME)).toBe(' (Acme)');
    expect(tenants.ofJob(null)).toBe('');
  });
});
