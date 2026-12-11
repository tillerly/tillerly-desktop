import { Injectable } from '@nestjs/common';
import { Entry } from '@napi-rs/keyring';
import { ErrorUtils } from '../../common/utils/error.utils';
import { ApiKeychain } from './api-keychain.port';
import { KEYCHAIN_SERVICE, LOCAL_SECRET_ACCOUNT } from './api-service.constants';

// The system's keychain through @napi-rs/keyring, as the API reads it (D186): the local secret's item
// read — its value never kept —; a locked keychain throws (on Linux, the Secret Service's
// unlock prompt dismissed: no one is there to answer it), which is the refusal.
@Injectable()
export class KeyringApiKeychain extends ApiKeychain {
  constructor(private readonly errors: ErrorUtils) {
    super();
  }

  refusalOf(): string | null {
    try {
      new Entry(KEYCHAIN_SERVICE, LOCAL_SECRET_ACCOUNT).getPassword();
      return null;
    } catch (error) {
      return this.errors.messageOf(error);
    }
  }
}
