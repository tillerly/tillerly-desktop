import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { ServiceNotInstalled } from '../service.errors';
import type { ControlRule, ServiceState } from '../service.interface';

// start, stop and restart (D157): what they are refused on, the first rule that does not hold.
@Injectable()
export class ServiceControlUtils {
  private readonly rules: readonly ControlRule[] = [
    // They act on the service installed: install writes it.
    {
      holds: (state) => state.installed,
      refusal: () => new ServiceNotInstalled(),
    },
  ];

  refusalOf(state: ServiceState): DomainError | null {
    return this.rules.find((rule) => !rule.holds(state))?.refusal() ?? null;
  }
}
