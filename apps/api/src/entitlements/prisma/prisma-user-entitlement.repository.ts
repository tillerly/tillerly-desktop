import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { ENTITLEMENT } from '../entitlements.constants';
import type { GivenEntitlement } from '../entitlements.interface';
import type { Entitlement } from '../entitlements.types';
import { UserEntitlementRepository } from '../user-entitlement.repository';
import {
  ENTITLEMENTS_ORDER,
  UserEntitlementMapper,
  entitlementSelect,
} from '../user-entitlement.mapper';

// A user's entitlements (D185) in `user_entitlements`: one given, in the transaction open, and kept as
// first given; the ones a user holds, in their order; the one person holding `local` here.
@Injectable()
export class PrismaUserEntitlementRepository extends UserEntitlementRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: PrismaTransactions,
    private readonly mapper: UserEntitlementMapper,
  ) {
    super();
  }

  // ON CONFLICT on the key only (user, entitlement): the row given first stays, and a second person
  // given `local` still collides with user_entitlements_one_local_person — a bare ON CONFLICT DO
  // NOTHING, as Prisma's createMany skipDuplicates writes it, would skip that one too, silently.
  async give(given: GivenEntitlement): Promise<void> {
    await this.transactions.client().$executeRaw`
      INSERT INTO user_entitlements (user_id, entitlement, given_by)
      VALUES (${given.userId}, ${given.entitlement}::"Entitlement", ${given.givenBy}::"EntitlementGiver")
      ON CONFLICT (user_id, entitlement) DO NOTHING`;
  }

  async heldBy(userId: string): Promise<Entitlement[]> {
    const rows = await this.prisma.userEntitlement.findMany({
      where: { userId },
      select: entitlementSelect,
      orderBy: ENTITLEMENTS_ORDER,
    });
    return this.mapper.toEntitlements(rows);
  }

  async findLocalPerson(): Promise<string | null> {
    const row = await this.prisma.userEntitlement.findFirst({
      where: { entitlement: ENTITLEMENT.local },
      select: { userId: true },
    });
    return row?.userId ?? null;
  }
}
