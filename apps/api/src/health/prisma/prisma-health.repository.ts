import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DATABASE_ANSWER_TIMEOUT_MS, SERVICE_HEALTH } from '../health.constants';
import type { ServiceHealthView } from '../health.types';
import { HealthRepository } from '../health.repository';

// `SELECT 1` on a connection of the pool: a refusal, or no answer within the timeout — the database
// down, unreachable, or every connection of the pool taken —, is the service unavailable.
@Injectable()
export class PrismaHealthRepository extends HealthRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async databaseHealth(): Promise<ServiceHealthView> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<ServiceHealthView>((resolve) => {
      timer = setTimeout(() => resolve(SERVICE_HEALTH.unavailable), DATABASE_ANSWER_TIMEOUT_MS);
    });
    const answered = this.prisma.$queryRaw`SELECT 1`.then(
      () => SERVICE_HEALTH.ok,
      () => SERVICE_HEALTH.unavailable,
    );
    return Promise.race([answered, late]).finally(() => clearTimeout(timer));
  }
}
