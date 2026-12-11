import { Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { SecretTokenUtils } from '../../../common/utils/secret-token.utils';
import { LocalSecretRefused } from '../local-sign-ins.errors';

// Whether the secret sent is this machine's local secret. Both are hashed with the key of the
// hashes first, so that the two compared always have the same length, and compared in constant time:
// how long a refusal takes tells nothing of the secret — as the platform's token is (PlatformTokenUtils).
@Injectable()
export class LocalSecretUtils {
  constructor(private readonly secrets: SecretTokenUtils) {}

  refusalOf(sent: string, localSecret: string, tokenKey: Buffer): LocalSecretRefused | null {
    return this.matches(sent, localSecret, tokenKey) ? null : new LocalSecretRefused();
  }

  private matches(sent: string, localSecret: string, tokenKey: Buffer): boolean {
    return timingSafeEqual(
      Buffer.from(this.secrets.hashOf(sent, tokenKey, 'hex'), 'hex'),
      Buffer.from(this.secrets.hashOf(localSecret, tokenKey, 'hex'), 'hex'),
    );
  }
}
