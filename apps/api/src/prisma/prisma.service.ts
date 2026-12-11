import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { PrismaClient } from '../generated/prisma/client';

// The service's PostgreSQL database (D109), through a pool of connections: several callers write at
// once, and the database holds every rule they could break together. The pool's size is the
// machine's (TILLERLY_DATABASE_POOL_SIZE, D122): pg's default of 10 was taken whole by one request.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super({
      adapter: new PrismaPg({ connectionString: config.databaseUrl, max: config.databasePoolSize }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
