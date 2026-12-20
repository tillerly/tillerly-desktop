import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { GroupKey } from '@/lib/i18n/keys';

// The words of the resolvers' rows that name an organization or its members, by the kind of the
// tenant shown (D174): an organization's say its limit and its members; a person's own has neither,
// and says the limit is theirs, set on Personal settings.
export interface ResolverWords {
  // Settings › Harness: how many of the person's resolvers run, up to the limit.
  slotsHint: GroupKey<'actors', 'slots.description'>;
  // Settings › Organization (Personal settings): the limit's row, its stepper, its range and what
  // lowering it does.
  limitHint: GroupKey<'actors', 'maximum.hint'>;
  limitLabel: GroupKey<'actors', 'maximum.label'>;
  limitRange: GroupKey<'actors', 'maximum.range'>;
  limitLowered: GroupKey<'actors', 'maximum.lower.description'>;
}

export const TENANT_WORDS: Record<TenantKind, ResolverWords> = {
  organization: {
    slotsHint: 'slots.description.organization',
    limitHint: 'maximum.hint.organization',
    limitLabel: 'maximum.label.organization',
    limitRange: 'maximum.range.organization',
    limitLowered: 'maximum.lower.description.organization',
  },
  personal: {
    slotsHint: 'slots.description.personal',
    limitHint: 'maximum.hint.personal',
    limitLabel: 'maximum.label.personal',
    limitRange: 'maximum.range.personal',
    limitLowered: 'maximum.lower.description.personal',
  },
};
