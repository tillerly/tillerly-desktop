import type { ElectronApplication } from '@playwright/test';

// The fake control plane a spec started (fake-control-plane.ts): where it listens, its example person,
// and how it is stopped.
export interface RunningFake {
  url: string;
  email: string;
  password: string;
  stop: () => void;
}

// The local feed of Tillerly Desktop's updates a spec started (update-feed.ts).
export interface RunningFeed {
  url: string;
  stop: () => Promise<void>;
}

// One application a spec started on a fake control plane and a feed of updates, each its own, and the
// home it runs in.
export interface Started {
  app: ElectronApplication;
  fake: RunningFake;
  feed: RunningFeed;
  home: string;
}

// What the fake Runner keeps of its service (fake-runner.mts): the pid of the Runner it serves.
export interface FakeRunnerState {
  serving: number | null;
}
