import { Injectable } from '@nestjs/common';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { OneTimeCodeMapper, openOneTimeCodeSelect } from '../one-time-code.mapper';
import { OneTimeCodeRepository } from '../one-time-code.repository';
import { ONE_TIME_CODE_TRIES } from '../one-time-codes.constants';
import type { NewOneTimeCode, OpenOneTimeCode } from '../one-time-codes.interface';
import type { OneTimeCodePurpose } from '../one-time-codes.types';

// The Prisma implementation of `OneTimeCodeRepository` (D189): the expired and spent rows deleted,
// a code saved over the one of its purpose and email, a try counted in one `UPDATE` that holds the
// row (`attempt`, at most `ONE_TIME_CODE_TRIES`), and a code checked and consumed once, by its id
// and its HMAC.
@Injectable()
export class PrismaOneTimeCodeRepository extends OneTimeCodeRepository {
  constructor(
    private readonly transactions: PrismaTransactions,
    private readonly mapper: OneTimeCodeMapper,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async deleteSpent(at: Date): Promise<void> {
    await this.transactions.client().oneTimeCode.deleteMany({
      where: { OR: [{ expiresAt: { lte: at } }, { tries: { gte: ONE_TIME_CODE_TRIES } }] },
    });
  }

  async save(code: NewOneTimeCode): Promise<void> {
    const data = this.mapper.toSaveData(code);
    await this.transactions.client().oneTimeCode.upsert({
      where: { purpose_email: { purpose: code.purpose, email: code.email } },
      create: data,
      update: data,
    });
  }

  // An UPDATE whose WHERE PostgreSQL reads again once it holds the row: codes typed at once wait for
  // each other, and no more than ONE_TIME_CODE_TRIES are ever counted.
  async attempt(
    purpose: OneTimeCodePurpose,
    email: string,
    at: Date,
  ): Promise<OpenOneTimeCode | null> {
    return this.transactions
      .client()
      .oneTimeCode.update({
        where: {
          purpose_email: { purpose, email },
          expiresAt: { gt: at },
          tries: { lt: ONE_TIME_CODE_TRIES },
        },
        data: { tries: { increment: 1 } },
        select: openOneTimeCodeSelect,
      })
      .then((row) => this.mapper.toOpen(row))
      .catch((error: unknown) =>
        this.errors.isRecordNotFound(error) ? null : Promise.reject(error),
      );
  }

  async countWithCode(id: string, codeHash: string): Promise<number> {
    return this.transactions.client().oneTimeCode.count({ where: { id, codeHash } });
  }

  async consume(id: string, codeHash: string): Promise<number> {
    const { count } = await this.transactions
      .client()
      .oneTimeCode.deleteMany({ where: { id, codeHash } });
    return count;
  }
}
