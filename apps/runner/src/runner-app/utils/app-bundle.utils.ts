import { Injectable } from '@nestjs/common';
import { existsSync } from 'node:fs';
import type { DomainError } from '../../common/domain-error';
import { RunnerAppNotBundled } from '../runner-app.errors';
import type { BundleRule } from '../runner-app.interface';

// tillerly-runner app (D157): what it is refused on — the app's main process missing beside the
// command, a Runner run from its compiled sources rather than its bundle.
@Injectable()
export class AppBundleUtils {
  private readonly rules: readonly BundleRule[] = [
    { holds: (entry) => existsSync(entry), refusal: (entry) => new RunnerAppNotBundled(entry) },
  ];

  refusalOf(entry: string): DomainError | null {
    return this.rules.find((rule) => !rule.holds(entry))?.refusal(entry) ?? null;
  }
}
