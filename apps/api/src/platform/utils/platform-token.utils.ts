import { Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { SecretTokenUtils } from '../../common/utils/secret-token.utils';
import { PlatformTokenRejected } from '../platform.errors';
import type { PlatformTokenCheck } from '../platform-internal.types';

// Whether the token sent to the platform API is the platform's (D114). Both are hashed with the key of
// the hashes first, so that the two compared always have the same length, and compared in constant
// time: how long a refusal takes tells nothing of the token.
@Injectable()
export class PlatformTokenUtils {
  constructor(private readonly secrets: SecretTokenUtils) {}

  refusalOf(sent: string | null, check: PlatformTokenCheck): PlatformTokenRejected | null {
    return this.matches(sent ?? '', check) ? null : new PlatformTokenRejected();
  }

  private matches(sent: string, { platformToken, tokenKey }: PlatformTokenCheck): boolean {
    return timingSafeEqual(
      Buffer.from(this.secrets.hashOf(sent, tokenKey, 'hex'), 'hex'),
      Buffer.from(this.secrets.hashOf(platformToken, tokenKey, 'hex'), 'hex'),
    );
  }
}
