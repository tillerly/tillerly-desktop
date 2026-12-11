import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../app-config';
import type { AppConfig } from '../config.interface';

// The instance's fact (D185), read here and nowhere else: an API that has a local secret is the
// one on a person's machine (TILLERLY_SECRETS=keychain). There POST /api/sign-ins/local answers, and
// the routes of the phase 2 with no user yet are refused; a hosted API has none, and serves them.
@Injectable()
export class LocalInstanceUtils {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  isLocal(): boolean {
    return this.config.localSecret !== null;
  }

  // The local secret the application's main process presents; null on a hosted API. Never logged,
  // never in a view or an error.
  secret(): string | null {
    return this.config.localSecret;
  }
}
