import { Injectable } from '@nestjs/common';
import { Entry } from '@napi-rs/keyring';
import { ErrorUtils } from '../../common/utils/error.utils';
import { ApiKeychain } from './api-keychain.port';
import {
  KEYCHAIN_MISSING,
  KEYCHAIN_OPTIONS,
  KEYCHAIN_SERVICE,
  LOCAL_SECRET_ACCOUNT,
} from './api-service.constants';
import type { KeychainRefusal } from './api-service.interface';

// The system's keychain through @napi-rs/keyring, as the API reads it (D186): the local secret's item
// read — its value never kept —; a locked keychain throws (on Linux, the Secret Service's
// unlock prompt dismissed: no one is there to answer it), and so does a Linux with no Secret Service,
// each told apart by its words (KEYCHAIN_MISSING), which are the refusal's.
@Injectable()
export class KeyringApiKeychain extends ApiKeychain {
  constructor(private readonly errors: ErrorUtils) {
    super();
  }

  refusalOf(): KeychainRefusal | null {
    try {
      new Entry(KEYCHAIN_SERVICE, LOCAL_SECRET_ACCOUNT, KEYCHAIN_OPTIONS).getPassword();
      return null;
    } catch (error) {
      const said = this.errors.messageOf(error);
      return { kind: KEYCHAIN_MISSING.test(said) ? 'missing' : 'locked', said };
    }
  }
}
