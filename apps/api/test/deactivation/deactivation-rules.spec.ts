import { describe, expect, test } from 'vitest';
import type { BuilderTicketRecord } from '../../src/builder/builder.interface';
import { DeactivationMapper } from '../../src/deactivation/deactivation.mapper';
import { DeactivationRulesUtils } from '../../src/deactivation/utils/deactivation-rules.utils';
import type { MemberRecord } from '../../src/members/members.types';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import { developerMember } from '../integration/database';
import type { LiveWorkView } from '../../src/deactivation/deactivation.types';

// Who may be deactivated (D74), on the rules and the mapper alone: an admin themselves and a member
// already deactivated refused, in that order; each kind of live work refusing alone, none refusing
// nothing; a plan of two planned tickets listed once, a started ticket bringing none.
const rules = new DeactivationRulesUtils();
const mapper = new DeactivationMapper(new SlotNameUtils());

const GRACE: MemberRecord = {
  id: 'grace',
  name: 'Grace',
  email: 'grace@example.com',
  role: 'member',
  deactivated: false,
};

const NOTHING: LiveWorkView = {
  builderTickets: [],
  plans: [],
  sessions: [],
  openTickets: 0,
  openHumanActions: 0,
};

const builderTicket = (key: string, plan: { id: string; title: string } | null) =>
  ({
    id: `bt-${key}`,
    key,
    summary: `Summary of ${key}`,
    planTicket: plan && { id: `pt-${key}`, planId: plan.id, planTitle: plan.title, position: 1 },
  }) as BuilderTicketRecord;

describe('DeactivationRulesUtils', () => {
  test('Given an admin and another member still there, when asked, then nothing refuses it; themselves, or one deactivated, are refused in that order', () => {
    expect(rules.refusalOf({ viewer: developerMember, member: GRACE })).toBeNull();
    expect(
      rules.refusalOf({
        viewer: developerMember,
        member: { ...GRACE, id: developerMember.memberId, deactivated: true },
      })?.code,
    ).toBe('DEACTIVATE_YOURSELF');
    expect(
      rules.refusalOf({ viewer: developerMember, member: { ...GRACE, deactivated: true } })?.code,
    ).toBe('MEMBER_ALREADY_DEACTIVATED');
  });

  test.each([
    ['a Builder ticket', { builderTickets: [{ id: 'bt', key: 'PAY-1', summary: 's' }] }],
    ['a plan', { plans: [{ id: 'plan', title: 'Refunds' }] }],
    ['a session', { sessions: [{ id: 'run', name: 'Resolver 1', ticketKey: null }] }],
    ['an open ticket', { openTickets: 1 }],
    ['an open item', { openHumanActions: 1 }],
  ])(
    'Given %s and nothing else, when the live work is asked, then it refuses the deactivation',
    (_, work) => {
      expect(
        rules.liveWorkRefusalOf({ name: 'Grace', liveWork: { ...NOTHING, ...work } })?.code,
      ).toBe('MEMBER_HAS_LIVE_WORK');
    },
  );

  test('Given no live work, when asked, then nothing refuses it', () => {
    expect(rules.liveWorkRefusalOf({ name: 'Grace', liveWork: NOTHING })).toBeNull();
  });
});

describe('DeactivationMapper.toLiveWork', () => {
  test('Given two planned tickets of one plan and a started one, when mapped, then the plan is there once, and a started ticket brings none', () => {
    const work = mapper.toLiveWork({
      builderTickets: [
        builderTicket('PAY-1', { id: 'refunds', title: 'Refunds' }),
        builderTicket('PAY-2', { id: 'refunds', title: 'Refunds' }),
        builderTicket('PAY-3', null),
      ],
      sessions: [
        {
          id: 'run-1',
          status: 'queued',
          actorType: 'resolver',
          slot: 2,
          projectId: 'p',
          ticketKey: 'PAY-1',
        },
      ],
      openTickets: 2,
      openHumanActions: 0,
    });

    expect(work.plans).toEqual([{ id: 'refunds', title: 'Refunds' }]);
    expect(work.builderTickets.map((ticket) => ticket.key)).toEqual(['PAY-1', 'PAY-2', 'PAY-3']);
    expect(work.sessions).toEqual([{ id: 'run-1', name: 'Resolver 2', ticketKey: 'PAY-1' }]);
  });
});
