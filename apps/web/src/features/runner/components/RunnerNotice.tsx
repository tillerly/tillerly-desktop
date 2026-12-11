import type { ComponentType } from 'react';
import { type RunnerNotice as Notice, runnerNoticeOf } from '../pairing';
import { RunnerOffline } from './RunnerOffline';
import { RunnerOutdated } from './RunnerOutdated';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

const NOTICE: Record<Notice, ComponentType<{ runner: RunnerView }>> = {
  outdated: RunnerOutdated,
  offline: RunnerOffline,
};

// What the page warns of under the member's Runner, if anything (runnerNoticeOf).
export const RunnerNotice = ({ runner }: { runner: RunnerView }) => {
  const notice = runnerNoticeOf(runner);
  if (notice === null) {
    return null;
  }
  const Shown = NOTICE[notice];
  return <Shown runner={runner} />;
};
