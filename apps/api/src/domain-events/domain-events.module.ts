import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { DomainEventMapper } from './domain-event.mapper';
import { DomainEventRepository } from './domain-event.repository';
import { DomainEventsService } from './domain-events.service';
import { PrismaDomainEventRepository } from './prisma/prisma-domain-event.repository';
import { PrismaDomainEventWriter } from './prisma/prisma-domain-event.writer';
import { DomainEventsUtils } from './utils/domain-events.utils';

// The outbox every context appends to and the Builder listens to. Global, like the database it
// writes: a producer only injects the writer and the service.
@Global()
@Module({
  imports: [EventEmitterModule.forRoot()],
  providers: [
    DomainEventsService,
    DomainEventMapper,
    DomainEventsUtils,
    PrismaDomainEventWriter,
    { provide: DomainEventRepository, useClass: PrismaDomainEventRepository },
  ],
  exports: [DomainEventsService, PrismaDomainEventWriter],
})
export class DomainEventsModule {}
