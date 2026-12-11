import { Injectable } from '@nestjs/common';
import type { RunLogLine } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunLogColumns } from './runs.interface';

// A run's numbered lines as the columns of `run_logs` they are written as.
@Injectable()
export class RunLogMapper {
  // Neither nested nor a detail unless the line says so.
  toColumns(lines: readonly RunLogLine[]): RunLogColumns {
    return {
      seqs: lines.map((line) => line.seq),
      kinds: lines.map((line) => line.kind),
      messages: lines.map((line) => line.message),
      nested: lines.map((line) => line.nested ?? false),
      details: lines.map((line) => line.detail ?? null),
    };
  }
}
