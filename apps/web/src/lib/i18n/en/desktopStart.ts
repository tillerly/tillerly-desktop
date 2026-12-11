// This machine's API's start in Tillerly Desktop: the approved words, verbatim — the failed start's
// wireframe and its two other kinds. A path, a version and the first line of what failed are figures
// of the sentence, never concatenated.
export const desktopStart = {
  // While this machine's API starts: its service installed, PostgreSQL started, a migration applied.
  starting: {
    title: 'Starting Tillerly…',
    body: 'The first start prepares its database: this can take a minute.',
  },
  // While its start waits for the system's keychain, locked: the person not signed in to their
  // desktop yet, the service started at boot. It goes on by itself once the keychain is unlocked.
  keychain: {
    title: 'Waiting for your keychain',
    body: "Tillerly keeps its secrets in your system's keychain, which is locked. Unlock it — signing in to your desktop usually does — and Tillerly goes on by itself.",
  },
  // Its start failed: the title by what failed.
  failed: {
    title: {
      migration: 'Tillerly could not update its database',
      postgres: 'Tillerly could not start its database',
      api: 'Tillerly could not start',
    },
    // Only when a copy was kept: first, that the data is safe.
    safe: 'Your data is safe: a copy from before the update was kept.',
    whatFailed: 'What failed',
    copy: 'The copy',
    showCopy: 'Show the copy',
    tryAgain: 'Try again',
    copyDetails: 'Copy the details',
    copied: 'The details are copied.',
    // No restore in one click: the same application would run the same migration again.
    goBack: 'To go back: install the version before this one, then put the copy back.',
    how: 'How',
    howSteps: {
      install: 'Install the version of Tillerly you had before this one.',
      putBack:
        'Quit Tillerly, then copy what the copy holds into the api folder beside it, in place of what is there.',
    },
    // Copy the details: what failed, its first line, the copy's path and the version.
    details: {
      kind: 'What failed: {{kind}}',
      firstLine: 'First line: {{firstLine}}',
      copy: 'The copy: {{path}}',
      noCopy: 'The copy: none was kept',
      version: 'Tillerly {{version}}',
    },
  },
  // The local sign-in refused, in approved words: the API
  // started, but it did not sign the person in with this machine's secret. Its title, what failed and
  // its first line — the failed start's words —, Try again and Copy the details, and nothing else.
  signInRefused: {
    title: 'Tillerly could not sign you in on this machine',
    details: {
      kind: 'What failed: the sign-in on this machine',
    },
  },
} as const;
