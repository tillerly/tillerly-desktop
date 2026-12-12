import { createOrganization, deleteOrganization } from './tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { TenantSettingsService } from '../../src/tenant-settings/tenant-settings.service';
import { developer, migratedDatabase, tenantSettingsOver, type TestDatabase } from './database';

// An organization's settings on a migrated PostgreSQL database (D119): the log retention of the
// development seed's organization the default, 30 days; a change kept when the settings are made
// again; a retention past the schema refused by PostgreSQL's `CHECK`; an organization made without
// its settings refused `TENANT_SETTINGS_NOT_FOUND`; the settings gone with their organization.
let db: TestDatabase;
let settings: TenantSettingsService;

beforeAll(async () => {
  db = await migratedDatabase();
  settings = tenantSettingsOver(db.prisma, db.transactions);
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe("An organization's settings, on a migrated PostgreSQL database (D119)", () => {
  test('Given the organization of the development seed, when its settings are read, then its log retention is the default, 30 days', async () => {
    expect(await settings.of(developer)).toEqual({ logRetentionDays: 30 });
  });

  test('Given a log retention changed, when the settings are read and made again, then the change stays: a second making leaves the row as it is', async () => {
    expect(await settings.update(developer, { logRetentionDays: 7 })).toEqual({
      logRetentionDays: 7,
    });

    await settings.ensureFor(developer.tenantId);

    expect(await settings.of(developer)).toEqual({ logRetentionDays: 7 });
    await settings.update(developer, { logRetentionDays: 30 });
  });

  test.each([0, 366])(
    'Given a log retention of %i days written past the schema, then PostgreSQL refuses it: the bounds are its CHECK',
    async (logRetentionDays) => {
      await expect(
        db.prisma.tenantSettings.update({
          where: { tenantId: developer.tenantId },
          data: { logRetentionDays },
        }),
      ).rejects.toThrow(/tenant_settings_log_retention_days_check/);
    },
  );

  test('Given an organization made without its settings, when they are read or changed, then it is refused TENANT_SETTINGS_NOT_FOUND', async () => {
    await createOrganization(db.prisma, { id: 'organization-bare', name: 'Bare' });
    const bare = { tenantId: 'organization-bare' };

    await expect(settings.of(bare)).rejects.toMatchObject({
      code: 'TENANT_SETTINGS_NOT_FOUND',
    });
    await expect(settings.update(bare, { logRetentionDays: 7 })).rejects.toMatchObject({
      code: 'TENANT_SETTINGS_NOT_FOUND',
    });
  });

  test('Given an organization deleted, then its settings go with it', async () => {
    await createOrganization(db.prisma, { id: 'organization-gone', name: 'Gone' });
    await settings.ensureFor('organization-gone');

    await deleteOrganization(db.prisma, 'organization-gone');

    expect(
      await db.prisma.tenantSettings.count({
        where: { tenantId: 'organization-gone' },
      }),
    ).toBe(0);
  });
});
