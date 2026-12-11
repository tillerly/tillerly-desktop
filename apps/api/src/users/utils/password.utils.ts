import { Inject, Injectable } from '@nestjs/common';
import { ConcurrencyGate } from '../../common/concurrency-gate';
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { PasswordIsEmail } from '../users.errors';
import { NOBODYS_PASSWORD_HASH, PASSWORD_HASHES, PASSWORD_HASHING } from '../users.constants';
import type { UserCredentials } from '../users.interface';
import type { StoredPassword } from '../users.types';
import { storedPasswordSchema } from '../users.validators';

const derive = (password: string, salt: Buffer, length: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, length, options, (error, key) => (error ? reject(error) : resolve(key))),
  );

// A person's password (D115), kept as Node's scrypt with a random salt, its parameters beside the
// hash so that raising them later leaves the old ones readable; compared in constant time. The
// password itself is never kept, logged or answered. Every scrypt waits its turn at the machine's gate
// (PASSWORD_HASHES, D122): on libuv's threads, more at once than CPUs only slows them all.
@Injectable()
export class PasswordUtils {
  constructor(@Inject(PASSWORD_HASHES) private readonly hashes: ConcurrencyGate) {}

  async hash(password: string): Promise<string> {
    const salt = randomBytes(PASSWORD_HASHING.saltBytes);
    const key = await this.hashes.run(() =>
      derive(password, salt, PASSWORD_HASHING.keyBytes, this.optionsOf(PASSWORD_HASHING)),
    );
    return [
      PASSWORD_HASHING.algorithm,
      PASSWORD_HASHING.cost,
      PASSWORD_HASHING.blockSize,
      PASSWORD_HASHING.parallelization,
      salt.toString('base64url'),
      key.toString('base64url'),
    ].join('$');
  }

  // Whether the password is the one of the hash; a hash that does not read is nobody's.
  async matches(password: string, hash: string): Promise<boolean> {
    const stored = storedPasswordSchema.safeParse(hash);
    return stored.success && this.keyMatches(password, stored.data);
  }

  // The user a sign-in names, when the password is theirs; null otherwise. An email with no user, or
  // a user with no password yet, is checked against a hash nobody's password makes, so that the
  // answer takes as long either way.
  async userWhosePasswordIs(
    credentials: UserCredentials | null,
    password: string,
  ): Promise<string | null> {
    const matches = await this.matches(
      password,
      credentials?.passwordHash ?? NOBODYS_PASSWORD_HASH,
    );
    return matches ? (credentials?.id ?? null) : null;
  }

  // A password is not its person's email, whatever its case or its spaces.
  refusalOf(email: string, password: string): PasswordIsEmail | null {
    return password.trim().toLowerCase() === email ? new PasswordIsEmail() : null;
  }

  private async keyMatches(password: string, stored: StoredPassword): Promise<boolean> {
    const expected = Buffer.from(stored.key, 'base64url');
    const key = await this.hashes.run(() =>
      derive(
        password,
        Buffer.from(stored.salt, 'base64url'),
        expected.length,
        this.optionsOf(stored),
      ),
    );
    return timingSafeEqual(key, expected);
  }

  private optionsOf({
    cost,
    blockSize,
    parallelization,
  }: Pick<StoredPassword, 'cost' | 'blockSize' | 'parallelization'>): ScryptOptions {
    return { N: cost, r: blockSize, p: parallelization, maxmem: PASSWORD_HASHING.maxMemory };
  }
}
