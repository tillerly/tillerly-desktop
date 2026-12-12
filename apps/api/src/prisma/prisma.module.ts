import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { PrismaTransactions } from './prisma-transactions';
import { Transactions } from './transactions';
import { PrismaErrorsUtils } from './utils/prisma-errors.utils';
import { TransactionPauseUtils } from './utils/transaction-pause.utils';
import { PeriodSqlUtils } from './utils/period-sql.utils';

// The global module of the database: `PrismaService`, `PrismaErrorsUtils`, `PeriodSqlUtils` and
// `PrismaTransactions`, also provided as `Transactions`, the token of a unit of work.
@Global()
@Module({
  providers: [
    PrismaService,
    PrismaErrorsUtils,
    TransactionPauseUtils,
    PeriodSqlUtils,
    PrismaTransactions,
    { provide: Transactions, useExisting: PrismaTransactions },
  ],
  exports: [PrismaService, PrismaErrorsUtils, PrismaTransactions, Transactions, PeriodSqlUtils],
})
export class PrismaModule {}
