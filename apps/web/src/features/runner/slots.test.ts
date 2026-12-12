import { describe, expect, test } from 'vitest';
import type { AgentRow } from '@/features/delivery';
import { sessionView } from '@/mocks/fixtures/runs';
import { slotCountsOf } from './slots';

// The figures beside the Runner's name: the resolvers busy out of all of them — running, waiting
// for the member or with a session queued — and the member's sessions queued.

// A slot as Work lists it: free, unless the test says what it does.
const slot = (
  actorType: AgentRow['actorType'],
  number: number,
  doing: AgentRow['doing'] = 'free',
): AgentRow => ({
  id: `${actorType}-${number}`,
  actorType,
  name: `${actorType} ${number}`,
  doing,
  subject: null,
  startedAt: null,
  to: null,
});

describe('slotCountsOf', () => {
  test('Given three resolvers — one running, one waiting for the member, one with a session queued — and a triage running, when the Runner’s figures are said, then two resolvers of three are busy, and the queued sessions are counted', () => {
    const rows = [
      slot('resolver', 1, 'running'),
      slot('resolver', 2, 'waitsForYou'),
      slot('resolver', 3, 'queued'),
      slot('triage', 1, 'running'),
    ];
    const runs = [
      sessionView({ id: 'run-1', actorType: 'resolver', slot: 1, status: 'running' }),
      sessionView({ id: 'run-2', actorType: 'resolver', slot: 3, status: 'queued' }),
      sessionView({ id: 'run-3', actorType: 'triage', slot: 1, status: 'queued' }),
    ];

    expect(slotCountsOf(rows, runs)).toEqual({ busy: 2, resolvers: 3, queued: 2 });
  });
});
