import type { z } from 'zod';
import type { signInFileSchema } from './sign-in.validators';

// What keeps a secret on this machine: the system's keychain — macOS's Keychain, libsecret or
// kwallet, behind Electron's safeStorage —, or nothing, where Linux has no keyring and safeStorage
// would only obscure it (basic_text).
export type KeychainBackend = 'system' | 'basic_text';

// Where the desktop sign-in's token is kept: its ciphertext in a file, its key in the keychain; or in
// memory only, signed in again at each start.
export type SignInKeeping = 'keychain' | 'memory';

// The file a desktop sign-in is kept in, as it is written and read.
export type SignInFile = z.infer<typeof signInFileSchema>;
