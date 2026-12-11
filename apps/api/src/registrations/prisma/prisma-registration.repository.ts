import { Injectable } from '@nestjs/common';
import { ONE_TIME_CODE_TRIES } from '../../common/common.constants';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { RegistrationMapper, openRegistrationSelect } from '../registration.mapper';
import { RegistrationRepository } from '../registration.repository';
import type { NewRegistration, OpenRegistration } from '../registrations.interface';

@Injectable()
export class PrismaRegistrationRepository extends RegistrationRepository {
  constructor(
    private readonly transactions: PrismaTransactions,
    private readonly mapper: RegistrationMapper,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async deleteSpent(at: Date): Promise<void> {
    await this.transactions.client().registration.deleteMany({
      where: { OR: [{ expiresAt: { lte: at } }, { tries: { gte: ONE_TIME_CODE_TRIES } }] },
    });
  }

  async save(registration: NewRegistration): Promise<void> {
    const data = this.mapper.toSaveData(registration);
    await this.transactions.client().registration.upsert({
      where: { email: registration.email },
      create: data,
      update: data,
    });
  }

  // An UPDATE whose WHERE PostgreSQL reads again once it holds the row: codes typed at once wait for
  // each other, and no more than ONE_TIME_CODE_TRIES are ever counted.
  async attempt(email: string, at: Date): Promise<OpenRegistration | null> {
    return this.transactions
      .client()
      .registration.update({
        where: { email, expiresAt: { gt: at }, tries: { lt: ONE_TIME_CODE_TRIES } },
        data: { tries: { increment: 1 } },
        select: openRegistrationSelect,
      })
      .then((row) => this.mapper.toOpen(row))
      .catch((error: unknown) =>
        this.errors.isRecordNotFound(error) ? null : Promise.reject(error),
      );
  }

  async countWithCode(id: string, codeHash: string): Promise<number> {
    return this.transactions.client().registration.count({ where: { id, codeHash } });
  }

  async consume(id: string, codeHash: string): Promise<number> {
    const { count } = await this.transactions
      .client()
      .registration.deleteMany({ where: { id, codeHash } });
    return count;
  }
}
