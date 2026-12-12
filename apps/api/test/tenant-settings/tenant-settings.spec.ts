import { describe, expect, test } from 'vitest';
import {
  LOG_RETENTION_CHOICES,
  MAX_LOG_RETENTION_DAYS,
  MIN_LOG_RETENTION_DAYS,
} from '../../src/tenant-settings/tenant-settings.constants';
import { TenantSettingsMapper } from '../../src/tenant-settings/tenant-settings.mapper';
import { updateTenantSettingsBodySchema } from '../../src/tenant-settings/tenant-settings.validators';

// A tenant's settings, their contract and their mapper (D119): a log retention of 1, 30 and 365
// days taken, 0, 366, 1.5 and a string refused; the choices Settings › Organization offers within
// the bounds and in order; the mapper's view, log retention and update.
const mapper = new TenantSettingsMapper();

describe("The organization's settings, their contract and their mapper (D119)", () => {
  test.each([MIN_LOG_RETENTION_DAYS, 30, MAX_LOG_RETENTION_DAYS])(
    'Given a log retention of %i days, when the body is read, then it is taken',
    (logRetentionDays) => {
      expect(updateTenantSettingsBodySchema.parse({ logRetentionDays })).toEqual({
        logRetentionDays,
      });
    },
  );

  test.each([0, 366, 1.5, '30'])(
    'Given a log retention of %s, when the body is read, then it is refused',
    (logRetentionDays) => {
      expect(updateTenantSettingsBodySchema.safeParse({ logRetentionDays }).success).toBe(false);
    },
  );

  test('Given the choices Settings › Organization offers, then each is within the bounds, in order', () => {
    expect(
      LOG_RETENTION_CHOICES.every(
        (days) => days >= MIN_LOG_RETENTION_DAYS && days <= MAX_LOG_RETENTION_DAYS,
      ),
    ).toBe(true);
    expect(Array.from(LOG_RETENTION_CHOICES)).toEqual(
      Array.from(LOG_RETENTION_CHOICES).sort((a, b) => a - b),
    );
  });

  test('Given a row, when it is mapped, then the view and the log retention carry its days, and a body becomes its update', () => {
    expect(mapper.toView({ logRetentionDays: 14 })).toEqual({ logRetentionDays: 14 });
    expect(mapper.toLogRetention({ tenantId: 'acme', logRetentionDays: 14 })).toEqual({
      tenantId: 'acme',
      logRetentionDays: 14,
    });
    expect(mapper.toUpdateData({ logRetentionDays: 7 })).toEqual({ logRetentionDays: 7 });
  });
});
