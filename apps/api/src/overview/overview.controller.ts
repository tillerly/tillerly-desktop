import { Get } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { AlertsService } from './alerts.service';
import type { Alert } from './overview.types';

@TenantController('')
export class OverviewController {
  constructor(private readonly alerts: AlertsService) {}

  @Get('alerts')
  listAlerts(@CurrentMemberOf() member: CurrentMember): Promise<Alert[]> {
    return this.alerts.list(member);
  }
}
