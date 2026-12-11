import { Injectable } from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import { SECRET_BYTES, TOKEN_HASH_ALGORITHM } from '../common.constants';
import type { SecretHashEncoding } from '../common.types';

// The secrets the API issues — a run's token, an invitation's, a Runner's token, the secret it asks
// about its pairing with and the code it prints —, and the hash each is kept by: an HMAC-SHA256 with
// the key the caller holds, TILLERLY_TOKEN_KEY (D95, AppConfig.tokenKey), never the secret itself, so that
// the rows alone do not let anyone try codes or tokens against them. Each table keeps its hashes in
// the encoding its rows were written in (a Runner's hex, an invitation's base64url). A hash written
// before the key (a plain SHA-256) matches nothing: each Runner pairs again once, an open invitation
// is revoked or expires.
@Injectable()
export class SecretTokenUtils {
  newSecret(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
  }

  hashOf(secret: string, key: Buffer, encoding: SecretHashEncoding): string {
    return createHmac(TOKEN_HASH_ALGORITHM, key).update(secret).digest(encoding);
  }
}
