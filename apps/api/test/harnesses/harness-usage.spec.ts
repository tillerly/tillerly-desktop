import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { HarnessDescriptor } from '../../src/harnesses/descriptors/harness-descriptor.port';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import type { HarnessRepository } from '../../src/harnesses/harness.repository';
import { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import { RUNNER_ANSWER_WAIT_MS } from '../../src/runners/runners.constants';
import type { HarnessMachineRecord } from '../../src/harnesses/harnesses.interface';
import type {
  HarnessAuthMode,
  HarnessUsageReport,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { HarnessUsageUtils } from '../../src/harnesses/utils/harness-usage.utils';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import {
  presenceOver,
  runnerOfMember,
  runnerOwnersOver,
  userOfMember,
} from '../runners/runner-owners-fixtures';
import type { RunnerAsk } from '../../src/runners/runners.interface';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// `HarnessUsageService` over a stand-in of the repository, with the real `RunnerPresenceService`:
// no reading, an API key and a harness that cannot tell, each said with nothing awaited; a reading
// of one member's Runner theirs only, a failed one keeping the limits read before; an account
// switched to an API key; Refresh asked with the API's time and awaited until a reading answers
// that ask, silent after `RUNNER_ANSWER_WAIT_MS`, refused `RUNNER_OFFLINE`; and one reading of the
// person's Runner read the same by each tenant of theirs (D179).
const DORA: OwnerRef = { tenantId: 'org-1', memberId: 'member-dora' };
const BEA: OwnerRef = { tenantId: 'org-1', memberId: 'member-bea' };
// Dora's own tenant (D174): the same person, the same machine, the same plan usage (D179).
const DORA_ALONE: OwnerRef = { tenantId: 'personal-dora', memberId: 'member-dora-alone' };
const PEOPLE = [
  { owner: DORA, userId: userOfMember(DORA) },
  { owner: DORA_ALONE, userId: userOfMember(DORA) },
  { owner: BEA, userId: userOfMember(BEA) },
];

// The person whose Runner reports the usage (D175).
const DORA_RUNNER = userOfMember(DORA);

const WINDOWS = [{ label: 'session', percent: 42, resets: '3pm' }];

// Claude Code reads its usage; the script harness cannot.
const registry = new HarnessDescriptors([
  { key: 'claude', readsUsage: true },
  { key: 'script', readsUsage: false },
] as unknown as HarnessDescriptor[]);

// The usage over a catalogue of two harnesses, each member on the login given, with the presence
// the API runs: Dora's Runner connected, Bea's not; what it is asked is recorded.
const usageOf = (authMode: Record<string, HarnessAuthMode> = {}) => {
  const harnessOf = (key: string, owner: OwnerRef): HarnessMachineRecord =>
    ({
      id: `harness-${key}`,
      key,
      name: key === 'claude' ? 'Claude Code' : 'Script',
      configuration: { authMode: authMode[owner.memberId] ?? 'account' },
    }) as HarnessMachineRecord;
  const repository = {
    findMachine: (id: string, owner: OwnerRef) =>
      Promise.resolve(id.startsWith('harness-') ? harnessOf(id.slice(8), owner) : null),
    refs: () =>
      Promise.resolve([
        { id: 'harness-claude', key: 'claude' },
        { id: 'harness-script', key: 'script' },
      ]),
  } as unknown as HarnessRepository;
  const owners = runnerOwnersOver(PEOPLE);
  const presence = presenceOver(undefined, owners);
  presence.arrived(runnerOfMember(DORA, 'laptop'));
  const asked: RunnerAsk[] = [];
  presence.asks.subscribe((ask) => asked.push(ask));
  const usage = new HarnessUsageService(
    repository,
    registry,
    presence,
    owners,
    new HarnessUsageUtils(),
    new RunnerAnswerUtils(),
  );
  return { usage, asked, presence };
};

const read = (
  reading: HarnessUsageReport['reading'],
  askedAt: Date | null = null,
): HarnessUsageReport => ({ key: 'claude', askedAt, reading });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-10T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("HarnessUsageService: the plan usage, as each member's Runner read it", () => {
  test('Given no reading yet, an API key, and a harness that cannot tell, when the usage is read, then it says so for each, nothing read and nothing awaited', async () => {
    const { usage } = usageOf({ [BEA.memberId]: 'api_key' });

    expect(await usage.get('harness-claude', DORA)).toStrictEqual({
      harnessId: 'harness-claude',
      state: 'unread',
      windows: [],
      details: null,
      message: null,
      readAt: null,
      answer: 'none',
    });
    expect(await usage.get('harness-claude', BEA)).toMatchObject({ state: 'api_key' });
    expect(await usage.get('harness-script', DORA)).toMatchObject({
      state: 'unsupported',
      message: 'Script does not tell the usage of its plan.',
    });
    await expect(usage.get('nowhere', DORA)).rejects.toMatchObject({
      code: 'HARNESS_NOT_FOUND',
    });
  });

  test("Given a reading of a member's Runner, then a failed one, when the usage is read, then the limits are theirs only, and the failure keeps the limits read before with when they were read, saying why", async () => {
    const { usage } = usageOf();

    await usage.record(
      DORA_RUNNER,
      read({ outcome: 'ok', windows: WINDOWS, details: 'Sonnet only' }),
    );
    const ok = await usage.get('harness-claude', DORA);
    vi.advanceTimersByTime(60_000);
    await usage.record(
      DORA_RUNNER,
      read({ outcome: 'error', message: 'Claude Code did not run /usage' }),
    );
    const failed = await usage.get('harness-claude', DORA);

    expect(ok).toMatchObject({
      state: 'ok',
      windows: WINDOWS,
      details: 'Sonnet only',
      message: null,
      readAt: '2026-10-10T12:00:00.000Z',
    });
    expect(failed).toMatchObject({
      state: 'error',
      windows: WINDOWS,
      details: 'Sonnet only',
      readAt: '2026-10-10T12:00:00.000Z',
      message: 'Claude Code did not run /usage',
    });
    expect(await usage.get('harness-claude', BEA)).toMatchObject({ state: 'unread' });
    const elsewhere = { ...read({ outcome: 'ok', windows: [], details: null }), key: 'nowhere' };
    await expect(usage.record(DORA_RUNNER, elsewhere)).rejects.toMatchObject({
      code: 'HARNESS_NOT_FOUND',
    });
  });

  test('Given a reading of an account, when the member switches to an API key, then the usage says it has no plan, whatever was read before and whatever arrives after', async () => {
    const logins: Record<string, HarnessAuthMode> = {};
    const { usage } = usageOf(logins);
    await usage.record(DORA_RUNNER, read({ outcome: 'ok', windows: WINDOWS, details: null }));

    logins[DORA.memberId] = 'api_key';
    await usage.record(DORA_RUNNER, read({ outcome: 'ok', windows: WINDOWS, details: null }));

    expect(await usage.get('harness-claude', DORA)).toMatchObject({
      state: 'api_key',
      windows: [],
    });
  });

  test("Given Refresh, when the member's Runner is connected, then it is asked with the API's time, and the usage is awaited until a reading answers that ask — not one that answers an earlier ask", async () => {
    const { usage, asked } = usageOf();

    await usage.refresh('harness-claude', DORA);
    const askedAt = asked[0]?.askedAt ?? null;
    const waiting = await usage.get('harness-claude', DORA);
    await usage.record(
      DORA_RUNNER,
      read({ outcome: 'ok', windows: [], details: null }, new Date('2026-10-10T11:00:00Z')),
    );
    const stillWaiting = await usage.get('harness-claude', DORA);
    vi.advanceTimersByTime(5_000);
    await usage.record(
      DORA_RUNNER,
      read({ outcome: 'ok', windows: WINDOWS, details: null }, askedAt),
    );

    expect(asked).toEqual([
      {
        userId: DORA_RUNNER,
        tenantId: DORA.tenantId,
        request: 'usage',
        askedAt: new Date('2026-10-10T12:00:00Z'),
        worktree: null,
      },
    ]);
    expect(waiting.answer).toBe('waiting');
    expect(stillWaiting.answer).toBe('waiting');
    expect(await usage.get('harness-claude', DORA)).toMatchObject({
      windows: WINDOWS,
      answer: 'none',
    });
  });

  test('Given Refresh never answered, when RUNNER_ANSWER_WAIT_MS passes, then the Runner is silent, until a reading arrives', async () => {
    const { usage } = usageOf();
    await usage.refresh('harness-claude', DORA);

    vi.advanceTimersByTime(RUNNER_ANSWER_WAIT_MS - 1);
    const lastWaiting = await usage.get('harness-claude', DORA);
    vi.advanceTimersByTime(1);
    const silent = await usage.get('harness-claude', DORA);
    await usage.record(DORA_RUNNER, read({ outcome: 'ok', windows: WINDOWS, details: null }));

    expect(lastWaiting.answer).toBe('waiting');
    expect(silent.answer).toBe('silent');
    expect((await usage.get('harness-claude', DORA)).answer).toBe('none');
  });

  test("Given Refresh, when the member's Runner is not connected, then it is refused RUNNER_OFFLINE and nothing is awaited; a harness not found is refused first", async () => {
    const { usage, asked } = usageOf();

    await expect(usage.refresh('harness-claude', BEA)).rejects.toMatchObject({
      code: 'RUNNER_OFFLINE',
    });
    await expect(usage.refresh('nowhere', DORA)).rejects.toMatchObject({
      code: 'HARNESS_NOT_FOUND',
    });
    expect(asked).toEqual([]);
    expect((await usage.get('harness-claude', BEA)).answer).toBe('none');
  });

  test('Given a change the Runner could not be asked about (null), when the usage is read, then nothing is awaited', async () => {
    const { usage } = usageOf();
    await usage.refresh('harness-claude', DORA);

    usage.asked('harness-claude', DORA_RUNNER, null);

    expect((await usage.get('harness-claude', DORA)).answer).toBe('none');
  });

  test("Given a reading of the person's Runner, when each tenant of theirs reads the usage, then it is the same reading — the machine's account's (D179)", async () => {
    const { usage } = usageOf();
    await usage.record(DORA_RUNNER, read({ outcome: 'ok', windows: WINDOWS, details: null }));

    expect(await usage.get('harness-claude', DORA)).toMatchObject({ windows: WINDOWS });
    expect(await usage.get('harness-claude', DORA_ALONE)).toMatchObject({ windows: WINDOWS });
    expect(await usage.get('harness-claude', BEA)).toMatchObject({ state: 'unread' });
  });
});
