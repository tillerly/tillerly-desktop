import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, loadAppConfig } from './app-config';
import type { KeychainKind } from './config.types';
import { resolveKeychainFacts } from './environment';
import { FileKeychain } from './keychain/file-keychain.adapter';
import { Keychain } from './keychain/keychain.port';
import { KeyringKeychain } from './keychain/keyring-keychain.adapter';
import { KeychainChoiceUtils } from './utils/keychain-choice.utils';
import { KeychainSecretsUtils } from './utils/keychain-secrets.utils';
import { LocalInstanceUtils } from './utils/local-instance.utils';

// Each keychain, by its kind: the system's, or the end-to-end tests' file the facts name.
const KEYCHAINS: Readonly<Record<KeychainKind, (testKeychain: string) => Keychain>> = {
  system: () => new KeyringKeychain(),
  test_file: (testKeychain) => new FileKeychain(testKeychain),
};

// The API's configuration, read once — its secrets from the system's keychain on a person's machine
// (D184), through the keychain's port; the end-to-end tests' file in its place only when
// KeychainChoiceUtils says so —, and the instance's fact read from it (LocalInstanceUtils).
@Global()
@Module({
  providers: [
    KeychainChoiceUtils,
    {
      provide: Keychain,
      inject: [KeychainChoiceUtils],
      useFactory: (choice: KeychainChoiceUtils): Keychain => {
        const facts = resolveKeychainFacts();
        return KEYCHAINS[choice.kindOf(facts)](facts.testKeychain ?? '');
      },
    },
    KeychainSecretsUtils,
    { provide: APP_CONFIG, useFactory: loadAppConfig, inject: [KeychainSecretsUtils] },
    LocalInstanceUtils,
  ],
  exports: [APP_CONFIG, LocalInstanceUtils],
})
export class ConfigModule {}
