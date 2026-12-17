import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { join } from 'node:path';
import { BehaviorSubject, distinctUntilChanged, map, type Observable } from 'rxjs';
import { JsonFileService } from '../../common/json-file.service';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { Keychain } from './keychain.port';
import { CIPHERTEXT_ENCODING, KEEPING_OF, SIGN_IN_FILE } from './sign-in.constants';
import type { HeldSignIn } from './sign-in.interface';
import type { SignInFile, SignInKeeping } from './sign-in.types';
import { signInFileSchema } from './sign-in.validators';

// The desktop sign-in's token (D175, D180), held by the main process alone: the page never reads
// it. Kept with Electron's safeStorage — its ciphertext in a 0600 file of the data folder, its key in
// the keychain — so that the person stays signed in across the application's starts; where the machine
// has no keyring, in memory only, never written. Held with the control plane that issued it, and given
// for that one only (`tokenFor`), whatever the order in which another is named and this one forgotten.
// Forgotten when the control plane says the sign-in ended (401) and when the person signs out
// (ControlPlaneForwarder), if it is still the one held when the request was sent.
@Injectable()
export class SignInTokenService implements OnModuleInit {
  private readonly logger = new Logger('RunnerApp');
  private readonly current = new BehaviorSubject<HeldSignIn | null>(null);
  // Whether a token is held now: the pairing's approval waits for one.
  readonly signedIn: Observable<boolean> = this.current.pipe(
    map((held) => held !== null),
    distinctUntilChanged(),
  );
  // Where the token is kept, once the keychain answered (onModuleInit, before the application's start).
  readonly keeping = new BehaviorSubject<SignInKeeping>('memory');

  constructor(
    private readonly keychain: Keychain,
    private readonly files: JsonFileService,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  // Where the token is kept, and the token kept by an earlier start, when the keychain keeps it and
  // still decrypts it. One kept before the file named its control plane is not read: nothing says whom
  // it may be sent to, and the person signs in again.
  async onModuleInit(): Promise<void> {
    this.keeping.next(KEEPING_OF[await this.keychain.backend()]);
    if (this.keeping.value !== 'keychain') {
      return;
    }
    const kept = this.files.read(this.path(), signInFileSchema);
    this.current.next(kept && (await this.heldOf(kept)));
  }

  token(): string | null {
    return this.current.value?.token ?? null;
  }

  // The token to send to a control plane: the one it issued, and no other's.
  tokenFor(controlPlane: string): string | null {
    return this.current.value?.controlPlane === controlPlane ? this.current.value.token : null;
  }

  // A token a control plane issued (Tillerly-Sign-In-Token): held, and its ciphertext written where the
  // keychain keeps the key.
  async keep(signIn: HeldSignIn): Promise<void> {
    this.current.next(signIn);
    await this.write(signIn);
  }

  private async write(signIn: HeldSignIn): Promise<void> {
    if (this.keeping.value !== 'keychain') {
      return;
    }
    const ciphertext = await this.keychain.encrypt(signIn.token);
    await this.files.write(this.path(), {
      ciphertext: ciphertext.toString(CIPHERTEXT_ENCODING),
      controlPlane: signIn.controlPlane,
    });
  }

  // The sign-in ended or the person signed out: the token forgotten, its file removed.
  async forget(): Promise<void> {
    this.current.next(null);
    await this.files.remove(this.path());
  }

  // What is held now, whichever control plane issued it: what `ended` is told was held when a request
  // was sent.
  held(): HeldSignIn | null {
    return this.current.value;
  }

  // The control plane answered that the sign-in of a request ended: what was held when it was sent is
  // forgotten, unless another was issued since — an answer that comes late says nothing of the sign-in
  // after it. Held of another control plane, and so never sent, it is forgotten too: kept, it would
  // count as signed in, and the sign-in this control plane asks for would never be made.
  async ended(held: HeldSignIn | null): Promise<void> {
    if (held !== this.current.value) {
      return;
    }
    await this.forget();
  }

  private async heldOf({ ciphertext, controlPlane }: SignInFile): Promise<HeldSignIn | null> {
    const token = await this.decrypted(ciphertext);
    return token === null ? null : { token, controlPlane };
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
