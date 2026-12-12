import { describe, expect, test } from 'vitest';
import { BuildStateUtils } from '../../src/work/builds/utils/build-state.utils';
import type { CommitBuild } from '../../src/work/builds/builds.interface';
// `BuildStateUtils`: the fold of a commit's builds (none waiting, a failed or cancelled one
// failing, a running one running, else passed); what a read announces; the head commit's fold and
// its failed builds, by the newest build of each pipeline — a green or running rebuild after a red
// one, a cancelled rebuild, only cancelled builds, two pipelines, one name on two providers.

const states = new BuildStateUtils();

describe('BuildStateUtils.fold', () => {
  test('Given no build on the commit, when it is folded, then the CI is waiting', () => {
    expect(states.fold([])).toBe('waiting');
  });

  test('Given one failed build among passed and running ones, when it is folded, then it failed', () => {
    expect(states.fold(['passed', 'running', 'failed'])).toBe('failed');
  });

  test('Given a cancelled build, when it is folded, then it counts as failed', () => {
    expect(states.fold(['passed', 'cancelled'])).toBe('failed');
  });

  test('Given a running build and no failed one, when it is folded, then it is running', () => {
    expect(states.fold(['passed', 'running'])).toBe('running');
  });

  test('Given every build passed, when it is folded, then it passed', () => {
    expect(states.fold(['passed', 'passed'])).toBe('passed');
  });
});

describe('BuildStateUtils.announced', () => {
  test('Given the same folded state before and after, when it is announced, then nothing is', () => {
    expect(states.announced('running', 'running')).toEqual([]);
  });

  test('Given a state that moved, when it is announced, then the new one is', () => {
    expect(states.announced('running', 'failed')).toEqual(['failed']);
  });
});

describe('BuildStateUtils.foldHead and failedOf', () => {
  const build = (
    facts: Partial<CommitBuild> & Pick<CommitBuild, 'pipeline' | 'number' | 'state'>,
  ) => ({
    provider: 'buildkite',
    commit: 'head',
    webUrl: `${facts.pipeline}#${facts.number}`,
    ...facts,
  });
  const builds = [
    build({ commit: 'old', state: 'failed', pipeline: 'A', number: 1 }),
    build({ state: 'passed', pipeline: 'B', number: 1 }),
    build({ state: 'cancelled', pipeline: 'C', number: 1 }),
  ];

  test('Given builds of an older commit and of the head, when the head is folded, then only the head counts', () => {
    expect(states.foldHead('head', builds)).toBe('failed');
    expect(states.foldHead(null, builds)).toBe('waiting');
  });

  test('Given the builds of a ticket, when its failed ones are asked, then they are the red builds of the head', () => {
    expect(states.failedOf('head', builds).map((one) => one.pipeline)).toEqual(['C']);
  });

  test('Given a red build and a green rebuild of the same pipeline, when the head is folded, then it passed and nothing is red', () => {
    const rebuilt = [
      build({ state: 'failed', pipeline: 'A', number: 10 }),
      build({ state: 'passed', pipeline: 'A', number: 11 }),
    ];

    expect(states.foldHead('head', rebuilt)).toBe('passed');
    expect(states.failedOf('head', rebuilt)).toEqual([]);
  });

  test('Given a red build and a rebuild still running, when the head is folded, then it is running', () => {
    const rebuilding = [
      build({ state: 'running', pipeline: 'A', number: 11 }),
      build({ state: 'failed', pipeline: 'A', number: 10 }),
    ];

    expect(states.foldHead('head', rebuilding)).toBe('running');
  });

  test('Given a green rebuild then a red one, when the head is folded, then the newest decides: it failed', () => {
    const broken = [
      build({ state: 'passed', pipeline: 'A', number: 11 }),
      build({ state: 'failed', pipeline: 'A', number: 12 }),
    ];

    expect(states.foldHead('head', broken)).toBe('failed');
    expect(states.failedOf('head', broken).map((one) => one.number)).toEqual([12]);
  });

  test('Given a green build and a newer rebuild that was cancelled, when the head is folded, then the cancelled one says nothing: it passed', () => {
    const stopped = [
      build({ state: 'passed', pipeline: 'A', number: 11 }),
      build({ state: 'cancelled', pipeline: 'A', number: 12 }),
    ];

    expect(states.foldHead('head', stopped)).toBe('passed');
  });

  test('Given only cancelled builds on a pipeline, when the head is folded, then it failed, with the newest as the red one', () => {
    const cancelled = [
      build({ state: 'cancelled', pipeline: 'A', number: 11 }),
      build({ state: 'cancelled', pipeline: 'A', number: 12 }),
    ];

    expect(states.foldHead('head', cancelled)).toBe('failed');
    expect(states.failedOf('head', cancelled).map((one) => one.number)).toEqual([12]);
  });

  test('Given a green rebuild on one pipeline and a red build on another, when the head is folded, then the other one still fails it', () => {
    const two = [
      build({ state: 'failed', pipeline: 'A', number: 10 }),
      build({ state: 'passed', pipeline: 'A', number: 11 }),
      build({ state: 'failed', pipeline: 'B', number: 3 }),
    ];

    expect(states.foldHead('head', two)).toBe('failed');
    expect(states.failedOf('head', two).map((one) => one.pipeline)).toEqual(['B']);
  });

  test('Given the same pipeline name on two providers, when the head is folded, then they are two pipelines', () => {
    const providers = [
      build({ provider: 'buildkite', state: 'failed', pipeline: 'ci', number: 10 }),
      build({ provider: 'other-ci', state: 'passed', pipeline: 'ci', number: 11 }),
    ];

    expect(states.foldHead('head', providers)).toBe('failed');
  });
});
