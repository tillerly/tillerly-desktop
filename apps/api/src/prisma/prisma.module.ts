import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { PrismaTransactions } from './prisma-transactions';
import { Transactions } from './transactions';
import { PrismaErrorsUtils } from './utils/prisma-errors.utils';
import { TransactionPauseUtils } from './utils/transaction-pause.utils';
import { PeriodSqlUtils } from './utils/period-sql.utils';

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
