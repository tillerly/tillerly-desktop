import { Module } from '@nestjs/common';
import { EntitlementsService } from './entitlements.service';
import { PrismaUserEntitlementRepository } from './prisma/prisma-user-entitlement.repository';
import { UserEntitlementMapper } from './user-entitlement.mapper';
import { UserEntitlementRepository } from './user-entitlement.repository';
import { OnlineAccessUtils } from './utils/online-access.utils';

// What a user may use of Tillerly (D185): the table user_entitlements, what each giver gives — a
// registration, an invitation, the first local sign-in, the development seed —, and the guard of the
// phase 2's routes. The guard is registered by TenancyModule, right after the member guard whose user
// it reads (Nest runs the global guards in the order they are met).
@Module({
  providers: [
    EntitlementsService,
    UserEntitlementMapper,
    OnlineAccessUtils,
    { provide: UserEntitlementRepository, useClass: PrismaUserEntitlementRepository },
  ],
  exports: [EntitlementsService, OnlineAccessUtils],
})
export class EntitlementsModule {}
