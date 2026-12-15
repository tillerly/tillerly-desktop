// The local secret (D185) as the main process reads it: from the system's keychain, where this
// machine's API made it at its first start, behind a port so that the tests read a file instead and
// never the person's keychain. Read only, and only by the main process: the window never sees it.
export abstract class LocalSecretStore {
  // The secret; null when there is none yet.
  abstract read(): string | null;
}
