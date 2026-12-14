import { describe, expect, test } from 'vitest';
import { invalidatedBy, type Probe } from '@/test/invalidation';
import type { WriteEffect } from './effects';
import { useWrite } from './use-write';

// What each effect makes the dashboard read again (D197), through `invalidatedBy`: a write that
// states the effect alone, run through the app's query client holding a read under every probe.
// A Record over the effects, so an effect added without its row does not compile.
const READ_AGAIN: Record<WriteEffect, Probe[]> = {
  session: ['actors', 'runs', 'overview'],
  ticket: ['actors', 'builder', 'delivery', 'projectTickets', 'plans', 'plan', 'overview'],
  plan: ['projectTickets', 'plans', 'plan'],
  planDrafts: ['plans', 'plan'],
  project: ['actors', 'projectTickets', 'overview', 'workspace', 'scan'],
  connector: ['actors', 'projectTickets', 'overview', 'workspace', 'connectors', 'scan'],
  harness: ['actors', 'overview', 'connectors', 'harness'],
  harnessRead: ['harness'],
  humanAction: ['actors', 'delivery', 'overview', 'workspace', 'scan'],
  people: ['people', 'me'],
  runner: ['runs', 'overview', 'runner', 'worktrees'],
  worktrees: ['worktrees'],
  triage: ['triage'],
  settings: ['overview', 'workspace', 'scan'],
  scan: ['scan'],
  prompts: ['prompts'],
  blocks: ['blocks'],
  policies: ['policies'],
  permissionRequests: ['policies', 'permissionRequests'],
  organization: ['organization'],
};

const EFFECTS = Object.keys(READ_AGAIN) as WriteEffect[];

// A write that changes nothing but states the effects given.
const writeOf = (effects: readonly WriteEffect[]) => () =>
  useWrite(async (): Promise<void> => undefined, effects);

describe('the effects of a write', () => {
  test.each(EFFECTS)(
    'Given a write stating the %s effect, when it succeeds, then the reads of its row are read again, and no other',
    async (effect) => {
      expect(await invalidatedBy(writeOf([effect]), undefined)).toEqual(READ_AGAIN[effect]);
    },
  );

  test('Given a write stating two effects that share reads, when it succeeds, then it reads again what either does', async () => {
    expect(await invalidatedBy(writeOf(['session', 'plan']), undefined)).toEqual([
      'actors',
      'runs',
      'projectTickets',
      'plans',
      'plan',
      'overview',
    ]);
  });
});
