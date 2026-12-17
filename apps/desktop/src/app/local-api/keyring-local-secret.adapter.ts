import { Entry } from '@napi-rs/keyring';
import {
  KEYCHAIN_OPTIONS,
  KEYCHAIN_SERVICE,
  LOCAL_SECRET_ACCOUNT,
} from '../../service/api/api-service.constants';
import { LocalSecretStore } from './local-secret.port';

// The local secret in the system's keychain, through @napi-rs/keyring (D186):
// the item this machine's API made, with the application's own binary — the one this main process
// runs on —, so that it is read with no dialog, where a confined session's read asks the person.
export class KeyringLocalSecret extends LocalSecretStore {
  read(): string | null {
    return (
      new Entry(KEYCHAIN_SERVICE, LOCAL_SECRET_ACCOUNT, KEYCHAIN_OPTIONS).getPassword() ?? null
    );
  }
}
