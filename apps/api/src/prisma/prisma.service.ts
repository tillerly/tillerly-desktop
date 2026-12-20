import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { DATABASE_SESSION_OPTIONS } from './prisma.constants';
import { PrismaClient } from '../generated/prisma/client';

// The service's PostgreSQL database (D109), through a pool of connections: several callers write at
// once, and the database holds every rule they could break together. The pool's size is the
// machine's (TILLERLY_DATABASE_POOL_SIZE, D122): pg's default of 10 was taken whole by one request.
// Every connection is in UTC, whatever the server's zone (DATABASE_SESSION_OPTIONS, D214).
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super({
      adapter: new PrismaPg({
        connectionString: config.databaseUrl,
        max: config.databasePoolSize,
        options: DATABASE_SESSION_OPTIONS,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
