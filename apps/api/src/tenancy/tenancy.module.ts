import { Global, Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/tenants.module';
import { APP_GUARD } from '@nestjs/core';
import { DevelopmentSeedService } from './development-seed.service';
import { Identity } from './identity.port';
import { PasswordIdentity } from './password-identity.adapter';
import { MemberGuard } from '../members/member.guard';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { OnlineGuard } from '../entitlements/online.guard';
import { MembersModule } from '../members/members.module';
import { TenantSettingsModule } from '../tenant-settings/tenant-settings.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { TeamsModule } from '../teams/teams.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { OwnerUtils } from './utils/owner.utils';
import { OwnershipUtils } from './utils/ownership.utils';
import { TenantLoopUtils } from './utils/tenant-loop.utils';

// Who is asking, and whose a row is (the Tenancy context): the identity port, its adapter over the
// sign-ins (D115), the development seed over the organizations, users, members and teams modules, the
// owner every context writes, and the rule that only the owner changes their work (D68).
// Global: every route is guarded, and every context writes its owner. The member guard is a
// members' file, registered here because it asks the identity port, which needs MembersModule; the
// guard of the phase 2's routes (entitlements/online.guard.ts) right after it, whose user it reads.
@Global()
@Module({
  imports: [
    OrganizationsModule,
    TenantSettingsModule,
    UsersModule,
    MembersModule,
    TeamsModule,
    SignInsModule,
    TenantsModule,
    EntitlementsModule,
  ],
  providers: [
    OwnerUtils,
    OwnershipUtils,
    TenantLoopUtils,
    DevelopmentSeedService,
    { provide: Identity, useClass: PasswordIdentity },
    { provide: APP_GUARD, useClass: MemberGuard },
    // After the member guard, whose user it reads (D185): the guard of the phase 2's routes.
    { provide: APP_GUARD, useClass: OnlineGuard },
  ],
  exports: [Identity, DevelopmentSeedService, OwnerUtils, OwnershipUtils, TenantLoopUtils],
})
export class TenancyModule {}
