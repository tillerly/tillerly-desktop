import { expect, test } from './support/answers';
import { StackApi, signIn } from './support/stack-api';
import type { MeRow, MeTenantRow, ProjectRow } from './support/support.interface';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';
import type { TenantSettingsView } from '@tillerly/contracts/tenant-settings/tenant-settings.types';

// The tenants of a person in the URL (D174): their own tenant and their organization listed, every
// route of the work under its tenant and none without, each tenant's settings its own, every page
// in the tenant its URL names — a link of before, a tenant not theirs —, and the organization's
// settings named Personal settings in their own tenant.

// A log retention none of the stack's tenants has: the member's own tenant's for a moment.
const OWN_RETENTION_DAYS = 7;
// A repositories folder for the member's own tenant for a moment: an absolute path.
const OWN_FOLDER = '/tmp/acme-own-repositories';

// The tenant in the URL (D174): every route of the work under /api/tenants/:tenantId, and no path
// without it. No screen shows it yet: the dashboard's own requests, made from the
// member's signed-in browser, drive it.
test.describe('The tenants of a person, in the URL', () => {
  test("Given the member signed in, when the dashboard asks who they are and calls the work in each tenant of theirs, then their own tenant and their organization are listed, the organization's work answers under its tenant, their own tenant has its work and none of an organization's people, and another tenant is not found", async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);

    // Who they are: their own tenant first, unnamed and with no role, then Development.
    const { tenants } = await api.get<MeRow>('/me');
    expect(tenants.map(({ kind, name, role }) => ({ kind, name, role }))).toEqual([
      { kind: 'personal', name: null, role: null },
      { kind: 'organization', name: 'Development', role: 'admin' },
    ]);
    const [own, organization] = tenants as [MeTenantRow, MeTenantRow];

    // Their organization by its tenant: its projects.
    const inTheOrganization = await api.get<ProjectRow[]>(`/tenants/${organization.id}/projects`);

    // Their own tenant: its work theirs, none of the organization's projects; no team.
    const inTheirOwn = await api.get<ProjectRow[]>(`/tenants/${own.id}/projects`);
    expect(
      inTheirOwn.filter(({ id }) => inTheOrganization.some((project) => project.id === id)),
    ).toEqual([]);
    expect(await api.refusal(`/tenants/${own.id}/teams`)).toEqual({
      status: 403,
      code: 'NOT_AN_ORGANIZATION',
    });

    // The platform's routes are outside a tenant: a super admin's, never the dashboard's, and
    // named in no published contract.
    expect((await api.refusal(`/tenants/${organization.id}/platform/organizations`)).status).toBe(
      404,
    );

    // A tenant not theirs answers as none at all.
    expect(await api.refusal('/tenants/no-such-tenant/projects')).toEqual({
      status: 404,
      code: 'TENANT_NOT_FOUND',
    });
  });

  test("Given the member signed in, when they read and change the settings in each tenant of theirs, then a route of the work has no path without its tenant (D174), their own tenant's log retention its own, changed by its owner and leaving the organization's as it was, and the repositories folder the person's, the same in both (D179)", async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const { tenants } = await api.get<MeRow>('/me');
    const [own, organization] = tenants as [MeTenantRow, MeTenantRow];

    // A route of the work is served under its tenant alone: without it, no route answers.
    for (const path of ['/api/runs', '/api/settings', '/api/organization/settings']) {
      expect((await page.request.get(path)).status(), path).toBe(404);
    }

    // The organization's, by its tenant: its settings and the member's workspace, each by its name.
    const retention = await api.get<TenantSettingsView>(`/tenants/${organization.id}/settings`);
    const workspace = await api.get<WorkspaceSettings>(`/tenants/${organization.id}/workspace`);

    // Their own tenant's log retention, changed by its owner: the organization's stays.
    const ownRetention = await api.get<TenantSettingsView>(`/tenants/${own.id}/settings`);
    await api.write('PATCH', `/tenants/${own.id}/settings`, {
      logRetentionDays: OWN_RETENTION_DAYS,
    });
    expect(await api.get<TenantSettingsView>(`/tenants/${own.id}/settings`)).toEqual({
      logRetentionDays: OWN_RETENTION_DAYS,
    });
    expect(await api.get<TenantSettingsView>(`/tenants/${organization.id}/settings`)).toEqual(
      retention,
    );

    // The repositories folder is the person's, one machine's (D179): written from their own tenant,
    // the organization's workspace reads it too; the source of its projects stays the organization's.
    const ownWorkspace = await api.get<WorkspaceSettings>(`/tenants/${own.id}/workspace`);
    await api.write('PATCH', `/tenants/${own.id}/workspace`, { reposRoot: OWN_FOLDER });
    expect((await api.get<WorkspaceSettings>(`/tenants/${own.id}/workspace`)).reposRoot).toBe(
      OWN_FOLDER,
    );
    expect(await api.get<WorkspaceSettings>(`/tenants/${organization.id}/workspace`)).toEqual({
      reposRoot: OWN_FOLDER,
      projectsSource: workspace.projectsSource,
    });

    // Back as the stack had them, so that no other spec sees the moment.
    await api.write('PATCH', `/tenants/${own.id}/settings`, ownRetention);
    await api.write('PATCH', `/tenants/${own.id}/workspace`, {
      reposRoot: ownWorkspace.reposRoot,
    });
  });

  test('Given the member signed in, when they open the dashboard, work in their own tenant from the sidebar’s menu and back, open a link of before and a tenant not theirs, then every page is in the tenant its URL names, a page their own tenant lacks opens its Work, a link of before opens in their organization, and a tenant not theirs is not found', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const { tenants } = await api.get<MeRow>('/me');
    const [own, organization] = tenants as [MeTenantRow, MeTenantRow];

    // The organization opens first, its pages under its tenant.
    expect(new URL(page.url()).pathname).toBe(`/t/${organization.id}/work`);
    const menu = page.getByRole('button', { name: /^Open the menu of / });
    await expect(menu).toContainText('Development');

    // Work in: their own tenant, named Personal, the same page there.
    await page.goto(`/t/${organization.id}/outcomes`);
    await menu.click();
    await expect(page.getByText('Work in')).toBeVisible();
    await expect(page.getByRole('menuitemradio', { name: 'Development' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('menuitemradio', { name: 'Personal' }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${own.id}/outcomes`));
    await expect(menu).toContainText('Personal');
    await expect(page.getByRole('heading', { name: 'Outcomes', level: 1 })).toBeVisible();

    // A page their own tenant lacks (the teams): working in it from there opens its Work.
    await page.goto(`/t/${organization.id}/settings/teams`);
    await menu.click();
    await page.getByRole('menuitemradio', { name: 'Personal' }).click();
    await page.waitForURL(`**/t/${own.id}/work`);

    // A link of before — the pairing's, written with no tenant — opens in the organization, its query
    // kept.
    await page.goto('/settings/runner?code=ABCD-1234');
    await page.waitForURL(`**/t/${organization.id}/settings/runner?code=ABCD-1234`);

    // A tenant not theirs: Page not found, and no frame.
    await page.goto('/t/no-such-tenant/work');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
  });

  test("Given the member signed in, when they open the settings an organization's admins set in their own tenant and then in their organization, then their own reads Personal settings, for their own work, and the organization's keeps its name", async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const { tenants } = await api.get<MeRow>('/me');
    const [own, organization] = tenants as [MeTenantRow, MeTenantRow];

    await page.goto(`/t/${own.id}/settings/organization`);
    await expect(page.getByRole('heading', { name: 'Personal settings', level: 1 })).toBeVisible();
    await expect(
      page.getByText('What holds for your own work, outside any organization.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Personal settings' })).toBeVisible();

    await page.goto(`/t/${organization.id}/settings/organization`);
    await expect(
      page.getByRole('heading', { name: 'Organization settings', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Organization settings' })).toBeVisible();
  });
});
