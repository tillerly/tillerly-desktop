import { describe, expect, test } from 'vitest';
import { ConcurrencyGate } from '../../src/common/concurrency-gate';

// `ConcurrencyGate` (D122): at most so many tasks at once, the others started in their order as one
// ends; a task that fails gives its failure to its caller, and the next starts.
//
// A task the test ends when it says: whether it started, and its end.
const held = () => {
  let end: () => void = () => undefined;
  let fail: (error: Error) => void = () => undefined;
  const state = { started: false };
  const task = () => {
    state.started = true;
    return new Promise<void>((resolve, reject) => {
      end = resolve;
      fail = reject;
    });
  };
  return { task, state, end: () => end(), fail: (error: Error) => fail(error) };
};

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('ConcurrencyGate: at most so many tasks at once, the others in turn (D122)', () => {
  test('Given a gate of 2 and four tasks at once, when the first ends, then two run at a time and the next in order starts', async () => {
    const gate = new ConcurrencyGate(2);
    const tasks = [held(), held(), held(), held()];
    const runs = tasks.map(({ task }) => gate.run(task));
    await settle();

    expect(tasks.map(({ state }) => state.started)).toEqual([true, true, false, false]);

    tasks[0].end();
    await settle();

    expect(tasks.map(({ state }) => state.started)).toEqual([true, true, true, false]);

    tasks.slice(1).forEach(({ end }) => end());
    await settle();
    tasks[3].end();
    await Promise.all(runs);
  });

  test("Given a gate of 1, when its task fails, then the failure is the caller's and the next task starts", async () => {
    const gate = new ConcurrencyGate(1);
    const [first, second] = [held(), held()];
    const failed = gate.run(first.task);
    const next = gate.run(second.task);
    await settle();

    first.fail(new Error('scrypt failed'));

    await expect(failed).rejects.toThrow('scrypt failed');
    await settle();
    expect(second.state.started).toBe(true);
    second.end();
    await next;
  });
});
