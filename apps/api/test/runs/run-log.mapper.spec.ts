import { describe, expect, test } from 'vitest';
import { RunLogMapper } from '../../src/runs/run-log.mapper';

// `RunLogMapper` (D122): a batch of a run's numbered lines as the columns of `run_logs`, each in
// the lines' order, neither nested nor a detail unless the line says so; an empty batch, every
// column empty.
const mapper = new RunLogMapper();

describe("RunLogMapper: a run's numbered lines as the columns of run_logs (D122)", () => {
  test('Given a batch with a nested line and a plain one, when it is written, then each column lists the lines in their order, and neither nested nor a detail unless the line says so', () => {
    expect(
      mapper.toColumns([
        { seq: 4, kind: 'tool', message: 'Read', nested: true, detail: 'src/a.ts' },
        { seq: 5, kind: 'text', message: 'Reading' },
      ]),
    ).toStrictEqual({
      seqs: [4, 5],
      kinds: ['tool', 'text'],
      messages: ['Read', 'Reading'],
      nested: [true, false],
      details: ['src/a.ts', null],
    });
  });

  test('Given an empty batch, when it is written, then every column is empty', () => {
    expect(mapper.toColumns([])).toStrictEqual({
      seqs: [],
      kinds: [],
      messages: [],
      nested: [],
      details: [],
    });
  });
});
