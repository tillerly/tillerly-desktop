#!/usr/bin/env node
/**
 * Refuses an end-to-end run while another holds the stack's ports (e2e-ports.mjs): the first step of
 * the e2e script of @tillerly/e2e, before Playwright, which empties the last run's results as it
 * starts.
 *
 *   node scripts/check-e2e-ports.mjs
 */
import { PORTS, portsRefusalOf, takenPortsOf } from './e2e-ports.mjs';

const refusal = portsRefusalOf(await takenPortsOf(Object.values(PORTS)));
if (refusal !== null) {
  console.error(`\n${refusal}\n`);
  process.exit(1);
}
