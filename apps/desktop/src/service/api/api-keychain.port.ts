import type { KeychainRefusal } from './api-service.interface';

// The system's keychain as the API's service reads it before it starts the API (D184): whether the
// item the API reads can be read now — a keychain locked, or a machine with none, answers why not —,
// behind a port so that the tests read a file of their own and never the person's keychain.
export abstract class ApiKeychain {
  // Null when the item can be read, or is not there yet (the API makes it at its first start); else
  // why it cannot: the keychain is locked, or there is none, in its own words.
  abstract refusalOf(): KeychainRefusal | null;
}
