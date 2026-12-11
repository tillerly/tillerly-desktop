import type { ParseKeys } from 'i18next';
import { tenantOf } from '@/features/members';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';

// The heading of Settings › Organization, by the kind of the tenant shown: an organization's names
// it, and says it holds for everyone there; a person's own says "Personal settings", for their own
// work alone.
export interface SettingsPageWords {
  title: ParseKeys<'organizationSettings'>;
  description: ParseKeys<'organizationSettings'>;
}

const PAGE_WORDS: Record<TenantKind, SettingsPageWords> = {
  organization: { title: 'page.title', description: 'page.description' },
  personal: { title: 'personalPage.title', description: 'personalPage.description' },
};

// A page outside every tenant (a test rendering it alone) reads as an organization's, as it read
// before the tenant was in the URL.
const OUTSIDE_A_TENANT: TenantKind = 'organization';

const kindOf = (me: MeView, tenantId: string | undefined): TenantKind =>
  (tenantId === undefined ? null : tenantOf(me, tenantId))?.kind ?? OUTSIDE_A_TENANT;

export const pageWordsOf = (me: MeView, tenantId: string | undefined): SettingsPageWords =>
  PAGE_WORDS[kindOf(me, tenantId)];
