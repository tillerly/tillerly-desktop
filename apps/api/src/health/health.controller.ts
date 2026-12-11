import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { BeforeSignIn } from '../members/before-sign-in.decorator';
import { HEALTH_PATH, SERVICE_STATUS_HTTP } from './health.constants';
import type { ServiceHealthView } from './health.types';
import { HealthRepository } from './health.repository';

// Whether the service and its database answer (D125), for a check from outside: no sign-in and no
// token, counted by the tight throttler of the routes reached without one (D97). Nothing is decided
// but the database's answer, so the controller asks the repository.
@Controller(HEALTH_PATH)
@BeforeSignIn()
export class HealthController {
  constructor(private readonly health: HealthRepository) {}

  @Get()
  async check(@Res({ passthrough: true }) response: Response): Promise<ServiceHealthView> {
    const health = await this.health.databaseHealth();
    response.status(SERVICE_STATUS_HTTP[health.status]);
    return health;
  }
}
