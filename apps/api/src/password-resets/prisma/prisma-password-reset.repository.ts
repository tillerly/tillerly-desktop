import { Injectable } from '@nestjs/common';
import { ONE_TIME_CODE_TRIES } from '../../common/common.constants';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { PasswordResetMapper, openPasswordResetSelect } from '../password-reset.mapper';
import { PasswordResetRepository } from '../password-reset.repository';
import type { NewPasswordReset, OpenPasswordReset } from '../password-resets.interface';

@Injectable()
export class PrismaPasswordResetRepository extends PasswordResetRepository {
  constructor(
    private readonly transactions: PrismaTransactions,
    private readonly mapper: PasswordResetMapper,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async deleteSpent(at: Date): Promise<void> {
    await this.transactions.client().passwordReset.deleteMany({
      where: { OR: [{ expiresAt: { lte: at } }, { tries: { gte: ONE_TIME_CODE_TRIES } }] },
    });
  }

  async save(reset: NewPasswordReset): Promise<void> {
    const data = this.mapper.toSaveData(reset);
    await this.transactions.client().passwordReset.upsert({
      where: { userId: reset.userId },
      create: data,
      update: data,
    });
  }

  // An UPDATE whose WHERE PostgreSQL reads again once it holds the row: codes typed at once wait for
  // each other, and no more than ONE_TIME_CODE_TRIES are ever counted.
  async attempt(userId: string, at: Date): Promise<OpenPasswordReset | null> {
    return this.transactions
      .client()
      .passwordReset.update({
        where: { userId, expiresAt: { gt: at }, tries: { lt: ONE_TIME_CODE_TRIES } },
        data: { tries: { increment: 1 } },
        select: openPasswordResetSelect,
      })
      .then((row) => this.mapper.toOpen(row))
      .catch((error: unknown) =>
        this.errors.isRecordNotFound(error) ? null : Promise.reject(error),
      );
  }

  async countWithCode(id: string, codeHash: string): Promise<number> {
    return this.transactions.client().passwordReset.count({ where: { id, codeHash } });
  }

  async consume(id: string, codeHash: string): Promise<number> {
    const { count } = await this.transactions
      .client()
      .passwordReset.deleteMany({ where: { id, codeHash } });
    return count;
  }
}
