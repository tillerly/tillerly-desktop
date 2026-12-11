import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { SecretTokenUtils } from '../../common/utils/secret-token.utils';
import {
  PAIRING_CODE,
  PAIRING_CODE_ALPHABET,
  PAIRING_CODE_GROUP,
  PAIRING_CODE_IGNORED,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_LOOKALIKES,
  PAIRING_CODE_SEPARATOR,
} from '../runners.constants';
import type { IssuedPairingCode } from '../runners.interface';

// A Runner's secrets: the pairing code it prints, the secret it asks about its pairing with, and the
// token it is given for it. Each is kept only as its hash, in hex.
@Injectable()
export class RunnerSecretsUtils {
  constructor(private readonly secrets: SecretTokenUtils) {}

  newCode(): IssuedPairingCode {
    const characters = Array.from(
      { length: PAIRING_CODE_LENGTH },
      () => PAIRING_CODE_ALPHABET[randomInt(PAIRING_CODE_ALPHABET.length)],
    ).join('');
    const code = `${characters.slice(0, PAIRING_CODE_GROUP)}${PAIRING_CODE_SEPARATOR}${characters.slice(PAIRING_CODE_GROUP)}`;
    return { code, characters };
  }

  // A code as a person may type it — lower case, with or without its separator or spaces, an O for a
  // zero — read into the characters it is kept by; null when it cannot be one.
  readCode(typed: string): string | null {
    const characters = [...typed.toUpperCase().replace(PAIRING_CODE_IGNORED, '')]
      .map((character) => PAIRING_CODE_LOOKALIKES[character] ?? character)
      .join('');
    return PAIRING_CODE.test(characters) ? characters : null;
  }

  // A Runner's token, or the secret it asks about its pairing with.
  newSecret(): string {
    return this.secrets.newSecret();
  }

  // Its hash, with the key of the hashes (TILLERLY_TOKEN_KEY, D95).
  hashOf(secret: string, key: Buffer): string {
    return this.secrets.hashOf(secret, key, 'hex');
  }
}
