import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthRepository } from './health.repository';
import { PrismaHealthRepository } from './prisma/prisma-health.repository';

// GET /api/health (D125): whether the service and its database answer.
@Module({
  controllers: [HealthController],
  providers: [{ provide: HealthRepository, useClass: PrismaHealthRepository }],
})
export class HealthModule {}
