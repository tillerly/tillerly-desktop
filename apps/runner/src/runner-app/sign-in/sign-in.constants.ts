import type { KeychainBackend, SignInKeeping } from './sign-in.types';

// Where the desktop sign-in's token is kept, under the data folder: its ciphertext, readable by
// the user only (JsonFileService writes 0600).
export const SIGN_IN_FILE = 'runner/sign-in.json';

// Where the token is kept by what the machine has: a keychain keeps its ciphertext on disk; none, the
// token stays in memory and the person signs in at each start.
export const KEEPING_OF: Readonly<Record<KeychainBackend, SignInKeeping>> = {
  system: 'keychain',
  basic_text: 'memory',
};

// The encoding of the ciphertext in its file.
export const CIPHERTEXT_ENCODING = 'base64';
