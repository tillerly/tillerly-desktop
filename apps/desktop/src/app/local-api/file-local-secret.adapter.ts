import { existsSync, readFileSync } from 'node:fs';
import { LOCAL_SECRET_ACCOUNT } from '../../service/api/api-service.constants';
import { LocalSecretStore } from './local-secret.port';
import { testKeychainFileSchema } from './local-api.validators';

// The local secret in the end-to-end tests' keychain: the file TILLERLY_TEST_KEYCHAIN names, which
// the API of the local stack writes; chosen by LocalSecretChoiceUtils, never in Tillerly Desktop
// installed.
export class FileLocalSecret extends LocalSecretStore {
  constructor(private readonly path: string) {
    super();
  }

  read(): string | null {
    return existsSync(this.path)
      ? (testKeychainFileSchema.parse(JSON.parse(readFileSync(this.path, 'utf8')))[
          LOCAL_SECRET_ACCOUNT
        ] ?? null)
      : null;
  }
}
