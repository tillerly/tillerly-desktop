import { Injectable } from '@nestjs/common';
import { USAGE_WARNING_PERCENT } from '../overview.constants';
import type { UsageAlert, UsageAlertsInput } from '../overview.interface';

@Injectable()
export class UsageAlertsUtils {
  // One alert per limit of the plan at or above the warning share.
  alertsOf({ harnessName, windows }: UsageAlertsInput): UsageAlert[] {
    return windows.flatMap((window): UsageAlert[] => {
      const reset = window.resets ? ` it resets ${window.resets}` : ' it resets';
      if (window.percent >= 100) {
        return [
          {
            level: 'error',
            title: `${harnessName}: ${window.label} limit reached`,
            message: `The sessions of the agents fail until${reset}`,
          },
        ];
      }
      if (window.percent >= USAGE_WARNING_PERCENT) {
        return [
          {
            level: 'warning',
            title: `${harnessName}: ${window.label} at ${window.percent}%`,
            message: `At 100% the sessions of the agents fail until${reset}`,
          },
        ];
      }
      return [];
    });
  }
}
