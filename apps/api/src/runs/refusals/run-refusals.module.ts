import { Module } from '@nestjs/common';
import { PrismaRunRefusalRepository } from './prisma/prisma-run-refusal.repository';
import { RunRefusalMapper } from './run-refusal.mapper';
import { RunRefusalQueriesService } from './run-refusal-queries.service';
import { RunRefusalRepository } from './run-refusal.repository';

// What a member's sessions were refused (D155), read for the Policy's page: a module of its own,
// apart from RunsModule, because PoliciesModule reads it and RunsModule imports PoliciesModule. It
// imports nothing — PrismaModule and CommonModule are global — and must never import a module that
// imports PoliciesModule, which would close that loop.
@Module({
  providers: [
    RunRefusalQueriesService,
    RunRefusalMapper,
    { provide: RunRefusalRepository, useClass: PrismaRunRefusalRepository },
  ],
  exports: [RunRefusalQueriesService],
})
export class RunRefusalsModule {}
