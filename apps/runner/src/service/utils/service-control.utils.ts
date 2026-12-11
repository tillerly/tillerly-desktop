import { Inject, Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { SERVICE_IDENTITY } from '../service.constants';
import { ServiceNotInstalled } from '../service.errors';
import type { ControlRule, ServiceIdentity, ServiceState } from '../service.interface';

// start, stop and restart (D157): what they are refused on, the first rule that does not hold —
// the refusal naming the command that installs this service (the Runner's, the API's).
@Injectable()
export class ServiceControlUtils {
  private readonly rules: readonly ControlRule[] = [
    // They act on the service installed: install writes it.
    {
      holds: (state) => state.installed,
      refusal: () => new ServiceNotInstalled(this.identity.installCommand),
    },
  ];

  constructor(@Inject(SERVICE_IDENTITY) private readonly identity: ServiceIdentity) {}

  refusalOf(state: ServiceState): DomainError | null {
    return this.rules.find((rule) => !rule.holds(state))?.refusal() ?? null;
  }
}
