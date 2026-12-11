import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import type { AppEnvironment } from '../config/config.types';
import { MembersService } from '../members/members.service';
import { TenantSettingsService } from '../tenant-settings/tenant-settings.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { Transactions } from '../prisma/transactions';
import { TeamsService } from '../teams/teams.service';
import { TenantsService } from '../tenants/tenants.service';
import { DEVELOPMENT_SEED } from './tenancy.constants';
import { UsersService } from '../users/users.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ENTITLEMENT_GIVER } from '../entitlements/entitlements.constants';

// The development seed (D33, D34): one organization with its settings (D119), one team and its
// person, admin of both — and their own tenant and `online` (D185), made with them at the first
// start —, by the fixed ids of DEVELOPMENT_SEED, which the migrations of the seed's data use too.
// Each family writes its own rows, in the order their foreign keys need; every write creates only
// what is missing, so a start that stopped halfway is completed by the next one — the person's team
// membership aside, written once with them — and running it at every start changes nothing but
// their password. The person gets the email of the first start (TILLERLY_DEV_USER_EMAIL), and at
// every start the password of TILLERLY_DEV_PASSWORD (D115), which they sign in with. They join the
// team once, when they are created: an admin who removes them later is not undone by the next
// start. In development only: online, organizations are the platform's (D114).
@Injectable()
export class DevelopmentSeedService {
  private readonly preparations: Record<AppEnvironment, () => Promise<void>> = {
    development: () => this.ensure(this.config.devUserEmail, this.config.devPassword),
    production: () => Promise.resolve(),
  };

  constructor(
    private readonly organizations: OrganizationsService,
    private readonly tenantSettings: TenantSettingsService,
    private readonly teams: TeamsService,
    private readonly users: UsersService,
    private readonly members: MembersService,
    private readonly tenants: TenantsService,
    private readonly entitlements: EntitlementsService,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // What the start needs before the first request: the seed, in development.
  async prepare(): Promise<void> {
    await this.preparations[this.config.environment]();
  }

  async ensure(email: string, password: string): Promise<void> {
    const seed = DEVELOPMENT_SEED;
    await this.organizations.ensure({ id: seed.organizationId, name: seed.organizationName });
    await this.tenantSettings.ensureFor(seed.organizationId);
    await this.teams.ensure({
      id: seed.teamId,
      organizationId: seed.organizationId,
      name: seed.teamName,
    });
    // The seed's person, their own tenant and `online` together: PostgreSQL finds the tenant at
    // commit, and the person is never without the organization's routes (D185).
    await this.transactions.run(async () => {
      await this.users.ensureDeveloper({ id: seed.userId, email });
      await this.tenants.ensurePersonal(seed.userId);
      await this.entitlements.give(seed.userId, ENTITLEMENT_GIVER.development_seed);
    });
    await this.users.setPassword(seed.userId, password);
    const created = await this.members.ensure({
      id: seed.memberId,
      tenantId: seed.organizationId,
      userId: seed.userId,
      role: 'admin',
    });
    const memberships = [{ teamId: seed.teamId, memberId: seed.memberId, role: 'admin' as const }];
    for (const membership of memberships.filter(() => created)) {
      await this.teams.ensureMember(membership);
    }
  }
}
