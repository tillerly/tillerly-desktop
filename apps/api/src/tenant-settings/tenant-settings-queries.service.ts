import { Injectable } from '@nestjs/common';
import type { LogRetention } from './tenant-settings.interface';
import { TenantSettingsRepository } from './tenant-settings.repository';

// What the other modules read of the tenants' settings: the log retentions, for the loop that
// deletes the expired logs (runs).
@Injectable()
export class TenantSettingsQueriesService {
  constructor(private readonly settings: TenantSettingsRepository) {}

  logRetentions(): Promise<LogRetention[]> {
    return this.settings.logRetentions();
  }
}
