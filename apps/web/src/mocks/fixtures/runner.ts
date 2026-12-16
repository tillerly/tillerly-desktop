import type {
  MyRunnerView,
  PairingRequestView,
  RunnerView,
} from '@tillerly/contracts/runners/runners.types';
import type { WorktreesView, WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';

// The member's Runner of the tests, typed by the contract. Imported by the tests only.
export const runnerView = (overrides: Partial<RunnerView> = {}): RunnerView => ({
  name: 'MacBook-Pro-Dora',
  online: true,
  state: 'online',
  lastSeenAt: new Date(Date.now() - 5_000).toISOString(),
  pairedAt: new Date(Date.now() - 24 * 60 * 60_000).toISOString(),
  runningSessions: 0,
  version: '0.1.0',
  outdated: false,
  ...overrides,
});

// The control plane the API says it is (MyRunnerView.controlPlaneUrl): online, behind its proxy.
export const CONTROL_PLANE_URL = 'https://tillerly.acme.example';

export const myRunnerView = (
  runner: RunnerView | null = runnerView(),
  paused = false,
): MyRunnerView => ({
  runner,
  paused,
  controlPlaneUrl: CONTROL_PLANE_URL,
});

// A Runner asking to be paired, twelve seconds ago.
export const pairingRequestView = (
  overrides: Partial<PairingRequestView> = {},
): PairingRequestView => ({
  name: 'bea-macbook',
  askedAt: new Date(Date.now() - 12_000).toISOString(),
  ...overrides,
});

// A worktree of the member's Runner, clean, of their project checkout, in slot 1's folder, its ticket
// in the Builder.
export const worktreeView = (overrides: Partial<WorktreeView> = {}): WorktreeView => ({
  id: '0123456789abcdef',
  ticket: 'PAY-123',
  builderTicketId: 'builder-ticket-pay-123',
  repository: 'checkout',
  project: { id: 'project-checkout', name: 'checkout' },
  branch: 'fix/PAY-123',
  changedAt: new Date(Date.now() - 2 * 60 * 60_000).toISOString(),
  uncommitted: false,
  notPushed: 0,
  unread: null,
  oldLayout: false,
  path: '/Users/you/projects/checkout.tickets/slot-1/PAY-123',
  inUse: false,
  removal: null,
  ...overrides,
});

// The worktrees as the member's Runner listed them a minute ago, nothing awaited.
export const worktreesView = (
  worktrees: WorktreeView[] = [worktreeView()],
  overrides: Partial<WorktreesView> = {},
): WorktreesView => ({
  answer: 'none',
  listedAt: new Date(Date.now() - 60_000).toISOString(),
  failure: null,
  worktrees,
  ...overrides,
});
