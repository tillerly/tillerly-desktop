import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { SECRET_BOX_ALGORITHM, SECRET_BOX_VERSION } from '../common.constants';
import type { OpenInput, SealInput } from '../common-internal.interface';

// Seals and opens a secret with AES-256-GCM under the key it is given: how CryptoService encrypts
// the stored credentials.
//
// AES-256-GCM: "v1:<iv>:<auth tag>:<ciphertext>", each part in base64.
@Injectable()
export class SecretBoxUtils {
  encrypt({ key, plaintext }: SealInput): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(SECRET_BOX_ALGORITHM, key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const parts = [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64'));
    return [SECRET_BOX_VERSION, ...parts].join(':');
  }

  decrypt({ key, value }: OpenInput): string {
    const [version, iv, tag, ciphertext] = value.split(':');
    if (version !== SECRET_BOX_VERSION || !iv || !tag || ciphertext === undefined) {
      throw new Error('Unsupported secret format');
    }
    const decipher = createDecipheriv(SECRET_BOX_ALGORITHM, key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64')),
      decipher.final(),
    ]);
    return plaintext.toString('utf8');
  }
}
