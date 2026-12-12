import { Injectable } from '@nestjs/common';
import type { BuildState } from '../../../connectors/ci/ci.types';
import type { CommitBuild } from '../builds.interface';
import type { FoldedBuildState } from '../builds.types';
import { FAILED_BUILD_STATES, SILENT_BUILD_STATES } from '../builds.constants';

// The CI state of a ticket's head commit: its builds folded by a table of rules (`fold`), the
// newest of each pipeline (`latestOf`), the head's folded state and failed builds, and what a read
// announces.
@Injectable()
export class BuildStateUtils {
  // The builds of one commit, folded: the first rule that holds wins, and the last always holds.
  private readonly foldRules: readonly [
    (states: readonly BuildState[]) => boolean,
    FoldedBuildState,
  ][] = [
    [(states) => states.length === 0, 'waiting'],
    [(states) => states.some((state) => FAILED_BUILD_STATES.has(state)), 'failed'],
    [(states) => states.some((state) => state === 'running'), 'running'],
    [() => true, 'passed'],
  ];

  fold(states: readonly BuildState[]): FoldedBuildState {
    return this.foldRules.find(([holds]) => holds(states))?.[1] ?? 'waiting';
  }

  // The builds of a ticket's head commit, folded: a ticket with no head commit has none yet.
  foldHead(headCommit: string | null, builds: readonly CommitBuild[]): FoldedBuildState {
    return this.fold(this.headOf(headCommit, builds).map((build) => build.state));
  }

  // The builds of the head commit that failed or were cancelled: what a fix of the build reads.
  failedOf<T extends CommitBuild>(headCommit: string | null, builds: readonly T[]): T[] {
    return this.headOf(headCommit, builds).filter((build) => FAILED_BUILD_STATES.has(build.state));
  }

  // The builds of one commit that count: for each pipeline of a provider, its newest build (by
  // number) that was not cancelled, or its newest when every one was. A green rebuild clears the red
  // build before it; a red one on another pipeline still counts.
  latestOf<T extends CommitBuild>(builds: readonly T[]): T[] {
    const pipelines = new Map<string, T[]>();
    for (const build of builds) {
      const key = JSON.stringify([build.provider, build.pipeline]);
      pipelines.set(key, [...(pipelines.get(key) ?? []), build]);
    }
    return [...pipelines.values()].flatMap((runs) => {
      const latest =
        this.newestOf(runs.filter((build) => !SILENT_BUILD_STATES.has(build.state))) ??
        this.newestOf(runs);
      return latest ? [latest] : [];
    });
  }

  private headOf<T extends CommitBuild>(headCommit: string | null, builds: readonly T[]): T[] {
    return this.latestOf(builds.filter((build) => build.commit === headCommit));
  }

  private newestOf<T extends CommitBuild>(builds: readonly T[]): T | undefined {
    return builds.reduce<T | undefined>(
      (newest, build) => (newest && newest.number >= build.number ? newest : build),
      undefined,
    );
  }

  // What a read of the builds announces: the new folded state, when it differs from the one before.
  announced(before: FoldedBuildState, after: FoldedBuildState): FoldedBuildState[] {
    return before === after ? [] : [after];
  }
}
