import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { join } from 'node:path';
import { BehaviorSubject, distinctUntilChanged, map, type Observable } from 'rxjs';
import { JsonFileService } from '../../common/json-file.service';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { Keychain } from './keychain.port';
import { CIPHERTEXT_ENCODING, KEEPING_OF, SIGN_IN_FILE } from './sign-in.constants';
import type { SignInKeeping } from './sign-in.types';
import { signInFileSchema } from './sign-in.validators';

// The desktop sign-in's token (D175, D180), held by the main process alone: the page never reads
// it. Kept with Electron's safeStorage — its ciphertext in a 0600 file of the data folder, its key in
// the keychain — so that the person stays signed in across the application's starts; where the machine
// has no keyring, in memory only, never written. Forgotten when the control plane says the sign-in
// ended (401) and when the person signs out (ControlPlaneForwarder).
@Injectable()
export class SignInTokenService implements OnModuleInit {
  private readonly logger = new Logger('RunnerApp');
  private readonly current = new BehaviorSubject<string | null>(null);
  // Whether a token is held now: the pairing's approval waits for one.
  readonly signedIn: Observable<boolean> = this.current.pipe(
    map((token) => token !== null),
    distinctUntilChanged(),
  );
  // Where the token is kept, once the keychain answered (onModuleInit, before the application's start).
  readonly keeping = new BehaviorSubject<SignInKeeping>('memory');

  constructor(
    private readonly keychain: Keychain,
    private readonly files: JsonFileService,
    private readonly optional: OptionalUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  // Where the token is kept, and the token kept by an earlier start, when the keychain keeps it and
  // still decrypts it.
  async onModuleInit(): Promise<void> {
    this.keeping.next(KEEPING_OF[await this.keychain.backend()]);
    const kept = this.optional
      .itemsWhen(this.keeping.value === 'keychain', [this.path()])
      .map((path) => this.files.read(path, signInFileSchema))
      .at(0);
    const tokens = await Promise.all(
      this.optional.listOf(kept).map((file) => this.decrypted(file.ciphertext)),
    );
    this.current.next(tokens.at(0) ?? null);
  }

  token(): string | null {
    return this.current.value;
  }

  // A token the control plane issued (Tillerly-Sign-In-Token): held, and its ciphertext written where
  // the keychain keeps the key.
  async keep(token: string): Promise<void> {
    this.current.next(token);
    await Promise.all(
      this.optional.itemsWhen(this.keeping.value === 'keychain', [token]).map(async (kept) =>
        this.files.write(this.path(), {
          ciphertext: (await this.keychain.encrypt(kept)).toString(CIPHERTEXT_ENCODING),
        }),
      ),
    );
  }

  // The sign-in ended or the person signed out: the token forgotten, its file removed.
  async forget(): Promise<void> {
    this.current.next(null);
    await this.files.remove(this.path());
  }

  // A ciphertext this keychain does not decrypt — another user's, a key renewed — is no token: the
  // person signs in again.
  private async decrypted(ciphertext: string): Promise<string | null> {
    try {
      return await this.keychain.decrypt(Buffer.from(ciphertext, CIPHERTEXT_ENCODING));
    } catch {
      this.logger.warn('The kept sign-in could not be read: sign in again');
      return null;
    }
  }

  private path(): string {
    return join(this.config.dataDir, SIGN_IN_FILE);
  }
}
