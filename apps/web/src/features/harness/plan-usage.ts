import type {
  HarnessUsageState,
  HarnessUsageView,
} from '@tillerly/contracts/harnesses/harnesses.types';
import { USAGE_WARNING_PERCENT } from '@tillerly/contracts/overview/overview.constants';

// What the page offers for each outcome of a plan usage reading. The limits of a plan (ok), a
// failed reading (error) and one the Runner has not made yet (unread) can be read now; an API key has
// no plan, and an unsupported harness cannot tell, so reading again would answer the same.
export const USAGE_REFRESHABLE: Record<HarnessUsageState, boolean> = {
  ok: true,
  error: true,
  api_key: false,
  unsupported: false,
  unread: true,
};

// Whether the agents count against the limits a reading speaks of: those of a plan (ok), or ones not
// read yet or read before a failure. An API key has no plan, and an unsupported harness says none: the
// page never says the agents share limits beside a reading that has none.
export const SHARES_LIMITS: Record<HarnessUsageState, boolean> = {
  ok: true,
  error: true,
  api_key: false,
  unsupported: false,
  unread: true,
};

// Refresh is offered once there is a reading that can change.
export const canRefresh = (reading: Pick<HarnessUsageView, 'state'> | undefined): boolean =>
  reading !== undefined && USAGE_REFRESHABLE[reading.state];

const FULL_PERCENT = 100;

// A limit past its end still fills its bar, and no more.
export const barValueOf = (percent: number): number => Math.min(percent, FULL_PERCENT);

// From the share at which the Overview warns, the bar says so too: one threshold, the API's.
export const isNearLimit = (percent: number): boolean => percent >= USAGE_WARNING_PERCENT;
