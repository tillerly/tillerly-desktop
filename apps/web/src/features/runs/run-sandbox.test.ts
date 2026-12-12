import { describe, expect, test } from 'vitest';
import {
  destinationsMessageOf,
  destinationText,
  refusedCount,
  summaryMissingOf,
} from './run-sandbox';
import type { RunSandboxView } from '@tillerly/contracts/runs/views/views.types';

// The Sandbox card's rules (D133): what stands for a summary not sent, active or ended; what stands
// in place of the destinations of each sandbox; the refused counted; an IPv6 address in brackets.
const confinedWith = (refused: ('loopback' | null)[]): RunSandboxView => ({
  mode: 'confined',
  destinations: refused.map((refusal, index) => ({
    host: `h${index}.test`,
    port: 443,
    connections: 1,
    firstAt: '2026-11-11T10:00:00.000Z',
    lastAt: '2026-11-11T10:00:00.000Z',
    refused: refusal,
  })),
  otherDestinations: 0,
});

describe('The Sandbox card’s rules (D133)', () => {
  test('Given a session with no summary of its sandbox, when its card is read, then an active one waits for it and an ended one has none', () => {
    expect([
      summaryMissingOf({ status: 'running' }),
      summaryMissingOf({ status: 'failed' }),
    ]).toEqual(['sandbox.pending', 'sandbox.missing']);
  });

  test('Given each sandbox, when what stands in place of its destinations is asked, then only a confined one that reached a host lists them', () => {
    expect(
      [
        { mode: 'none' as const, destinations: [], otherDestinations: 0 },
        { mode: 'read_only' as const, destinations: [], otherDestinations: 0 },
        confinedWith([]),
        confinedWith([null]),
      ].map(destinationsMessageOf),
    ).toEqual(['sandbox.none', 'sandbox.read_only', 'sandbox.noDestination', null]);
  });

  test('Given destinations refused and reached, when the refused are counted, then only they are', () => {
    expect(refusedCount(confinedWith(['loopback', null, 'loopback']))).toBe(2);
  });

  test('Given a host name and an IPv6 address, when a destination is written, then the address is in brackets', () => {
    expect([
      destinationText({ host: 'registry.npmjs.org', port: 443 }),
      destinationText({ host: '::1', port: 5432 }),
    ]).toEqual(['registry.npmjs.org:443', '[::1]:5432']);
  });
});
