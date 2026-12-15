import { Inject, Injectable } from '@nestjs/common';
import { Registry } from '../common/registry';
import { ServiceManager } from './service-manager.port';
import { SERVICE_MANAGER_LIST } from './service.constants';
import { ServicePlatformUnsupported } from './service.errors';

// The service managers, by platform: launchd and systemd --user; none on Windows.
@Injectable()
export class ServiceManagers extends Registry<ServiceManager> {
  constructor(@Inject(SERVICE_MANAGER_LIST) managers: readonly ServiceManager[]) {
    super(
      managers,
      (manager) => manager.platform,
      (platform) => new ServicePlatformUnsupported(platform),
    );
  }
}
