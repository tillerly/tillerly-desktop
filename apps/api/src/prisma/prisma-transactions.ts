import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { TRANSACTION_ATTEMPTS } from './prisma.constants';
import { PrismaService } from './prisma.service';
import { BusyTryAgain } from './prisma.errors';
import type { CommittedTransaction, OpenTransaction } from './prisma.interface';
import type { PrismaTransactionClient } from './prisma.types';
import { Transactions } from './transactions';
import { PrismaErrorsUtils } from './utils/prisma-errors.utils';
import { TransactionPauseUtils } from './utils/transaction-pause.utils';

// The open interactive transaction of the current call, kept in its async context, so that a module
// writes its own table in a transaction another module opened without either knowing the other.
// Every transaction of the service is one of these (D111, D113): Serializable, so that what it read
// still holds when it commits, as when one ran at a time (SQLite, until D109); one PostgreSQL refuses
// for a conflict with another (P2034) runs again, whole, after a pause, up to TRANSACTION_ATTEMPTS
// times, and is then answered BUSY_TRY_AGAIN (D122). Its work therefore writes the database only:
// what it announces is drained after the commit (the outbox).
// Inside `run`, only a repository writing through `client()` may be called: a statement on
// PrismaService itself runs on another connection of the pool, outside the transaction, and waits for
// a row the transaction holds.
@Injectable()
export class PrismaTransactions extends Transactions {
  private readonly logger = new Logger('PrismaTransactions');
  private readonly open = new AsyncLocalStorage<OpenTransaction>();
  // The savepoints' names, unique in the process: a part may open inside another.
  private parts = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly errors: PrismaErrorsUtils,
    private readonly pauses: TransactionPauseUtils,
  ) {
    super();
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    const joined = this.open.getStore();
    return joined ? this.part(joined.client, work) : this.attempt(work);
  }

  // The client of the transaction open in this call, else the service's own.
  client(): PrismaTransactionClient {
    return this.open.getStore()?.client ?? this.prisma;
  }

  // Work that must see what the transaction open in this call writes — the outbox's drain — runs once
  // the outermost transaction committed, outside it: what it reaches through `client()` or `run` is the
  // service's own client, never the transaction that closed, and it reads the committed rows (another
  // connection of the pool would not see them before). A transaction that fails, or runs again after a
  // conflict, never runs what it asked. Outside a transaction, it runs now.
  afterCommit(work: () => void): void {
    const open = this.open.getStore();
    return open ? void open.committed.push(work) : this.open.exit(work);
  }

  // A unit of work that joins the open transaction runs as a part of it, behind a SAVEPOINT: when it
  // fails, its own writes are undone and its failure thrown, and the transaction goes on if its caller
  // catches it — PostgreSQL otherwise refuses every statement after a failed one (25P02). A refusal a
  // repository reads as an answer (a unique violation) stays one.
  private async part<T>(transaction: PrismaTransactionClient, work: () => Promise<T>): Promise<T> {
    this.parts += 1;
    const savepoint = `part_${this.parts}`;
    await transaction.$executeRawUnsafe(`SAVEPOINT ${savepoint}`);
    try {
      const result = await work();
      await transaction.$executeRawUnsafe(`RELEASE SAVEPOINT ${savepoint}`);
      return result;
    } catch (error) {
      await transaction.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${savepoint}`);
      throw error;
    }
  }

  // Commits, then runs what the committed attempt asked for: a failure of that work is never taken for
  // the transaction's, and never runs it again.
  private async attempt<T>(work: () => Promise<T>): Promise<T> {
    const { result, committed } = await this.commit(work, 0);
    committed.forEach((after) => after());
    return result;
  }

  // The retry at the edge of the database: a failure other than a conflict is the caller's. What a
  // failed attempt asked to run after it goes with it.
  private async commit<T>(
    work: () => Promise<T>,
    conflicts: number,
  ): Promise<CommittedTransaction<T>> {
    const committed: (() => void)[] = [];
    try {
      const result = await this.prisma.$transaction(
        (client) => this.open.run({ client, committed }, work),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return { result, committed };
    } catch (error) {
      if (!this.errors.isTransactionConflict(error)) {
        throw error;
      }
      return this.afterConflict(work, conflicts + 1);
    }
  }

  // A conflict: the transaction runs again after a pause, random and growing with its conflicts, so
  // that those it conflicted with do not run again with it (D122); after the last attempt, the
  // caller is told to ask again in a moment — never a 500, which says the service failed.
  private async afterConflict<T>(
    work: () => Promise<T>,
    conflicts: number,
  ): Promise<CommittedTransaction<T>> {
    if (conflicts >= TRANSACTION_ATTEMPTS) {
      this.logger.warn(`A transaction conflicted ${conflicts} times: answered BUSY_TRY_AGAIN`);
      throw new BusyTryAgain();
    }
    await this.pauses.after(conflicts);
    return this.commit(work, conflicts);
  }
}
