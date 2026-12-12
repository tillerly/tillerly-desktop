import { LOG_RETENTION_CHOICES } from '@tillerly/contracts/tenant-settings/tenant-settings.constants';
import type { UpdateTenantSettingsBody } from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { updateTenantSettingsBodySchema } from '@tillerly/contracts/tenant-settings/tenant-settings.validators';

// The log retention of Settings › Organization (D119): the choices its select offers, the body a
// choice sends, and the days a shorter one keeps, which it asks about first.
//
// The log retentions the select offers: the contract's choices, and the organization's own when
// it is none of them — set through the API, which takes any number within the bounds.
export const retentionChoicesOf = (current: number): readonly number[] =>
  Array.from(new Set([current].concat(LOG_RETENTION_CHOICES))).sort((a, b) => a - b);

export const retentionBody = (days: number): UpdateTenantSettingsBody =>
  updateTenantSettingsBodySchema.parse({ logRetentionDays: days });

// A shorter retention deletes logs that cannot be brought back: it asks first, naming the days
// kept; a longer or the same one is saved at once.
export const retentionLoweringOf = (current: number, next: number): number | null =>
  next < current ? next : null;
