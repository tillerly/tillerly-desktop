import { describe, expect, test } from 'vitest';
import { CoalesceUtils } from '../../src/common/utils/coalesce.utils';

// CoalesceUtils.coalesced: one run of a task at a time, and one more after it for whatever was
// asked meanwhile — every caller gets a run that started after it asked, even when the run before
// failed.

// A task whose runs end when the test says, each answering what it read when it started.
const taskOf = () => {
  let state = 'a';
  const ends: (() => void)[] = [];
  let started = 0;
  const task = () => {
    started += 1;
    const read = state;
    return new Promise<string>((resolve) => ends.push(() => resolve(read)));
  };
  return {
    task,
    change: (next: string) => {
      state = next;
    },
    end: async (index: number) => {
      ends[index]?.();
      await new Promise((resolve) => setImmediate(resolve));
    },
    started: () => started,
  };
};

describe('CoalesceUtils.coalesced: one run at a time, and a run after it for what was asked meanwhile', () => {
  test('Given a run going on, when it is asked twice more after a change, then one more run follows, with the change, and both callers get it — never the run that started before they asked', async () => {
    const runs = taskOf();
    const run = new CoalesceUtils().coalesced(runs.task);

    const first = run();
    runs.change('b');
    const second = run();
    const third = run();
    await runs.end(0);
    await runs.end(1);

    expect(await first).toBe('a');
    expect(await second).toBe('b');
    expect(await third).toBe('b');
    expect(runs.started()).toBe(2);
  });

  test('Given a run that fails, when it was asked again meanwhile, then the next run still starts; and after it, a new ask starts a run of its own', async () => {
    let calls = 0;
    const run = new CoalesceUtils().coalesced(() => {
      calls += 1;
      return calls === 1 ? Promise.reject(new Error('boom')) : Promise.resolve(calls);
    });

    const failed = run();
    const next = run();

    await expect(failed).rejects.toThrow('boom');
    expect(await next).toBe(2);
    expect(await run()).toBe(3);
  });
});
