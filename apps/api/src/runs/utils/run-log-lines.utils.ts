import { Injectable } from '@nestjs/common';
import type { LogEntry, SummaryFacts } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunPlan } from '../planning/planning.interface';
import type { PlannableRun } from '../runs.interface';
import { RunOutcomeUtils } from './run-outcome.utils';

// The lines the dispatch writes of its own into a run's log: the first, and the last ones.
@Injectable()
export class RunLogLinesUtils {
  constructor(private readonly outcomes: RunOutcomeUtils) {}

  // "Resolver 2 starting on payments with sonnet (resumed conversation) · implements ACME-1"
  starting(
    slotName: string,
    run: Pick<PlannableRun, 'project' | 'plan'>,
    { job, targetNote }: Pick<RunPlan, 'job' | 'targetNote'>,
  ): LogEntry {
    const resumed = job.resumeSessionId ? ' (resumed conversation)' : '';
    const target = targetNote ? ` · ${targetNote}` : '';
    return {
      kind: 'system',
      message: `${slotName} starting on ${this.subjectOf(run)} with ${job.model}${resumed}${target}`,
    };
  }

  // The summary line of how the run ended, and its error after it when it failed.
  ending(facts: SummaryFacts, error: string | null): LogEntry[] {
    const summary: LogEntry = { kind: 'result', message: this.outcomes.summaryLine(facts) };
    return error ? [summary, { kind: 'stderr', message: error }] : [summary];
  }

  // What a run works on: its project, else its plan.
  subjectOf({ project, plan }: Pick<PlannableRun, 'project' | 'plan'>): string {
    return project?.name ?? (plan && `the plan "${plan.title}"`) ?? 'its task';
  }
}
