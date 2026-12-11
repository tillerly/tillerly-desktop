import { Injectable } from '@nestjs/common';
import type { PrismaTransactionClient } from '../../../prisma/prisma.types';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { heldPlanWhere } from '../prisma-plan.queries';

// A write its owner asks of a plan, held by them, as every Prisma repository of Planning writes
// it: the plan, its conversation and its implementation.
@Injectable()
export class HeldPlanUtils {
  constructor(private readonly errors: PrismaErrorsUtils) {}

  // The plan held for its owner's write, first in its transaction: an update its where must find, so
  // that a plan no longer theirs fails the whole transaction (P2025). The write changes nothing.
  async hold(tx: PrismaTransactionClient, owner: OwnerRef, planId: string): Promise<void> {
    await tx.plan.update({
      where: heldPlanWhere(owner, planId),
      data: { ownerId: owner.memberId },
      select: { id: true },
    });
  }

  // A held write: 1 once written, 0 when the plan was not held and nothing was.
  held<T>(write: Promise<T>): Promise<number> {
    return write.then(
      () => 1,
      (error: unknown) => (this.errors.isRecordNotFound(error) ? 0 : Promise.reject(error)),
    );
  }
}
