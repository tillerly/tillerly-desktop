import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { SecretTokenUtils } from '../../common/utils/secret-token.utils';
import { ONE_TIME_CODE_DIGITS, ONE_TIME_CODE_HASH_ENCODING } from '../one-time-codes.constants';

// A code of six digits a person types from an email: a registration's, a password reset's (D189). Only
// its HMAC with TILLERLY_TOKEN_KEY is kept, as a password link's token's (D95); its five tries and its
// fifteen minutes are its table's.
@Injectable()
export class OneTimeCodeUtils {
  constructor(private readonly tokens: SecretTokenUtils) {}

  // A new code, each of the million equally likely.
  newCode(): string {
    return randomInt(0, 10 ** ONE_TIME_CODE_DIGITS)
      .toString()
      .padStart(ONE_TIME_CODE_DIGITS, '0');
  }

  hashOf(code: string, key: Buffer): string {
    return this.tokens.hashOf(code, key, ONE_TIME_CODE_HASH_ENCODING);
  }
}
