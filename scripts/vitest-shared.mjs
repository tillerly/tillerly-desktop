/**
 * What every package's Vitest configuration shares: the tests' share of the machine. The gate runs
 * the suites one after the other on the machine of the person running it, beside their other work —
 * other sessions, Docker's virtual machine, an endpoint's security agent —, and under a load of 30
 * to 45 on 8 CPUs the dashboard's tests time out at 5 s, each passing alone.
 */
import { availableParallelism } from 'node:os';

// What every package's Vitest configuration shares: half the machine's cores as workers, and how
// long a test rendered in jsdom may take, as the gate runs beside the person's other work.
//
// Half the machine's cores, one at least: on 8 cores the suites took as long with 4 workers as with
// Vitest's default of 7 (the API 187 s against 210, the dashboard 64 against 60), and loaded it half
// as much.
export const TEST_WORKERS = Math.max(1, Math.floor(availableParallelism() / 2));

// How long a test of a suite rendered in jsdom — the dashboard, the control panel, the interface's
// package — may take before it fails: 5 s, Vitest's default, three times over, as the gate ran three
// times slower under the machine's other work.
export const JSDOM_TEST_TIMEOUT_MS = 15_000;
