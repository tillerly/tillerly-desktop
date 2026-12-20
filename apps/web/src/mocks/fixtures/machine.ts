import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { desktopMachineSchema } from '@tillerly/desktop/bridge/bridge.validators';

// The person's machine as Tillerly Desktop tells the page (D206): its own API, ready, one variable, one
// command confirmed, a cache added.
const READY: DesktopMachine = {
  here: true,
  phase: 'online',
  why: null,
  name: 'acme-macbook',
  version: '0.1.0',
  sessions: 0,
  busy: false,
  actions: ['show_logs'],
  pairing: { notice: null, code: null, otherMachine: null, reason: null },
  failure: null,
  installed: true,
  variables: ['NPM_TOKEN'],
  confirmed: [
    {
      id: 'line-1',
      variable: null,
      command: 'docker compose up',
      confirmedAt: '2026-12-12T09:00:00.000Z',
    },
  ],
  asksAgain: false,
  confirmationsWaiting: 0,
  logs: { command: null, notOpened: null },
  mutes: { muted: ['session_failed'], problem: null },
  settings: { harnessPaths: {}, caches: ['/Users/dora/.cargo'], noRead: [], linkAllow: [] },
  keeping: 'keychain',
};

// The same with the fields a test changes, read by the bridge's own contract.
export const desktopMachine = (changes: Partial<DesktopMachine> = {}): DesktopMachine =>
  desktopMachineSchema.parse(
    Object.fromEntries(Object.entries(READY).concat(Object.entries(changes))),
  );
