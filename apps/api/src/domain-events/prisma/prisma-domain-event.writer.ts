import { Injectable } from '@nestjs/common';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { DomainEventMapper } from '../domain-event.mapper';
import type { AnnouncedWrite } from '../domain-events.interface';
import { DomainEventsService } from '../domain-events.service';
import type { DomainEventTransaction } from './prisma-domain-event.types';

// How a producer's Prisma repository writes a fact and its events: in one transaction, so that an
// event exists exactly when its fact does, and dispatched once it committed. A write announcing
// nothing returns no event, and only its own statements run. Inside a transaction another module
// opened (Transactions.run, D46), the fact and its events join it: they commit with it, and the
// dispatch starts once that outermost transaction committed (PrismaTransactions.afterCommit), outside
// it: its read of the outbox sees the events, and its listeners write on their own.
@Injectable()
export class PrismaDomainEventWriter {
  constructor(
    private readonly transactions: PrismaTransactions,
    private readonly mapper: DomainEventMapper,
    private readonly events: DomainEventsService,
  ) {}

  async transaction<T>(
    write: (tx: DomainEventTransaction) => Promise<AnnouncedWrite<T>>,
  ): Promise<T> {
    const value = await this.transactions.run(async () => {
      const tx = this.transactions.client();
      const announced = await write(tx);
      await tx.domainEvent.createMany({
        data: announced.events.map((event) => this.mapper.toData(event)),
      });
      this.transactions.afterCommit(() => this.events.dispatch());
      return announced.value;
    });
    return value;
  }
}
