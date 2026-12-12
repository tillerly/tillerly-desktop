import { describe, expect, test } from 'vitest';
import { ResolversBusy } from '../../src/actors/actors.errors';
import { ActorRulesUtils } from '../../src/actors/utils/actor-rules.utils';
import { ResolverSlotsUtils } from '../../src/actors/utils/resolver-slots.utils';

// `ActorRulesUtils`, built with `new`: the resolvers change their number, another actor asked to
// run as several is refused; what runs for a member — their own number under the limit, the limit
// when they set none —; a change that lowers and one that does not; above the limit, or several
// planners, refused; and `ResolversBusy` naming one resolver, several, or none when their sessions
// ended meanwhile.
const rules = new ActorRulesUtils(new ResolverSlotsUtils());

describe('ActorRulesUtils.instancesRefusal', () => {
  test('Given the resolvers, when their number changes, then nothing refuses it', () => {
    expect(
      rules.instancesRefusal({ actorType: 'resolver', actorName: 'Resolver', instances: 3 }),
    ).toBeNull();
  });

  test('Given another actor asked to run as several, when it is changed, then it is refused', () => {
    const refusal = rules.instancesRefusal({
      actorType: 'planner',
      actorName: 'Planner',
      instances: 2,
    });
    expect(refusal?.code).toBe('SINGLE_INSTANCE_ACTOR');
    expect(refusal?.message).toBe('The planner runs as a single instance');
  });
});

describe("A member's resolvers (D58, D72)", () => {
  const resolver = {
    id: 'actor-resolver',
    type: 'resolver' as const,
    name: 'Resolver',
    description: '',
    instances: 3,
  };
  const planner = { ...resolver, id: 'actor-planner', type: 'planner' as const, name: 'Planner' };

  test('Given an organization allowing three, when a member set none, two or five, then they run three, two, and three', () => {
    expect(rules.slotsOf(resolver, null)).toBe(3);
    expect(rules.slotsOf(resolver, 2)).toBe(2);
    expect(rules.slotsOf(resolver, 5)).toBe(3);
    expect(rules.slotsOf(planner, 2)).toBe(1);
  });

  test('Given three, when a member asks for one, three or five, then one lowers, three and five do not', () => {
    expect(rules.changeOf(3, 1)).toBe('lowered');
    expect(rules.changeOf(3, 3)).toBe('kept');
    expect(rules.changeOf(3, 5)).toBe('kept');
  });

  test('Given an organization allowing three, when a member asks for four, or for two planners, then it is refused; three resolvers are not', () => {
    const asked = { actorType: 'resolver' as const, actorName: 'Resolver', maximum: 3 };

    expect(rules.slotsRefusal({ ...asked, slots: 3 })).toBeNull();
    expect(rules.slotsRefusal({ ...asked, slots: 4 })).toMatchObject({
      code: 'RESOLVERS_ABOVE_MAXIMUM',
      message: 'The organization allows 3 at most: ask an admin of it to raise it',
    });
    expect(
      rules.slotsRefusal({ actorType: 'planner', actorName: 'Planner', maximum: 1, slots: 2 }),
    ).toMatchObject({ code: 'SINGLE_INSTANCE_ACTOR' });
  });
});

describe('ResolversBusy: the resolvers read after the refusal', () => {
  test('Given one resolver, several, or none because its sessions ended meanwhile, when the refusal is made, then it names them, or tells to lower again', () => {
    expect(new ResolversBusy([3]).message).toBe(
      'Your resolver 3 still has a session queued or running: lower your resolvers once it ends',
    );
    expect(new ResolversBusy([2, 3]).message).toBe(
      'Your resolvers 2, 3 still have sessions queued or running: lower your resolvers once they end',
    );
    expect(new ResolversBusy([]).message).toBe(
      'A session of yours on a resolver this turns off just ended: lower your resolvers again',
    );
  });
});
