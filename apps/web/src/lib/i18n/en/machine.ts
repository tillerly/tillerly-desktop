// The person's machine (D205, D206): what Tillerly Desktop tells of it, on Settings › This machine and
// Harness. What runs the sessions is never named: nobody runs it.
export const machine = {
  actions: {
    start: 'Start',
    stop: 'Stop',
    restart: 'Restart',
    try_again: 'Try again',
    show_logs: 'Show the logs',
    // The pairing, with another's control plane (D180).
    pair: 'Pair this machine',
    cancel_pairing: 'Cancel the pairing',
    approve_again: 'Try again',
    pair_again: 'Pair again…',
  },
  // Why the machine can't run sessions, under its state (D205).
  why: {
    refused: 'Tillerly did not accept this machine: {{reason}}.',
    unanswered: 'it did not answer',
    command: 'What runs them on this machine could not be started.',
    ends: 'What runs them on this machine stops as soon as it starts. The logs say why.',
    silent: 'What runs them on this machine does not answer. The logs say why.',
  },
  failure: {
    title: 'The last command failed',
  },
  pairing: {
    sign_in: 'Sign in to Tillerly to pair this machine.',
    pairing: 'Pairing this machine…',
    declined: 'Your sessions stay on {{machine}}.',
    refused: 'This machine could not be paired: {{reason}}.',
  },
  // Where the machine has no keyring (D180).
  keeping:
    'This machine has no keyring: Tillerly keeps your sign-in until it quits, and you sign in again at each start.',
  // A change not confirmed in the application's dialog, or refused, the failure then said by the page.
  notDone: 'Nothing was changed.',
  remove: {
    label: 'Remove',
    // Named for a screen reader by what it removes.
    named: 'Remove {{name}}',
  },
  variables: {
    title: 'Variables',
    hint: 'What your sessions get beyond PATH. Values are never shown, and each change starts what runs them again.',
    none: 'No variable: your sessions get PATH and the language only.',
    notReady: 'You can add a variable once this machine is ready.',
    add: 'Add variable',
    change: 'Change',
    changeNamed: 'Change {{name}}',
    cancel: 'Cancel',
    value: 'Value',
    valueHint: 'At most 4,096 characters, on one line.',
    name: {
      label: 'Name',
      invalid: 'Letters, digits and _, not starting with a digit.',
      reserved: 'Tillerly sets this one itself: choose another name.',
      taken: 'Already a variable: change it instead.',
    },
    dialog: {
      add: {
        title: 'Add a variable',
        description: 'Every session on this machine gets it. Tillerly asks you to confirm it.',
        confirm: 'Add',
      },
      change: {
        title: 'Change {{name}}',
        description: 'Type its new value: the one it has is never shown.',
        confirm: 'Change',
      },
    },
  },
  confirmed: {
    title: 'Confirmed commands',
    hint: 'What this machine lets out of the sandbox.',
    none: 'No command confirmed: each is asked at the first session that needs it.',
    again:
      'Tillerly set this machine up again: any command you had confirmed is asked again at the first session that needs it.',
  },
  notifications: {
    title: 'Notifications',
    hint: 'What your machines tell you. The same on each of them.',
    kinds: {
      human_action: 'Needs you',
      build_failed: 'Build failed',
      pull_request_opened: 'Pull request opened',
      session_failed: 'Session failed',
      permission_request: 'Permission requests',
    },
    locked: 'A session waits for your answer',
    problems: {
      not_paired: 'You can choose them once this machine is ready.',
      unreachable: 'Tillerly does not answer: trying again.',
      not_saved: 'Your change was not saved.',
    },
  },
  sandbox: {
    title: 'Sandbox',
    hint: 'Where your sessions may go on this machine, beyond their own folder.',
    // The closed section's line.
    counts: {
      caches_one: '{{count}} writable folder',
      caches_other: '{{count}} writable folders',
      noRead_one: '{{count}} kept from them',
      noRead_other: '{{count}} kept from them',
      linkAllow_one: '{{count}} allowed link',
      linkAllow_other: '{{count}} allowed links',
    },
    titles: {
      caches: 'Folders they may write',
      noRead: 'Folders they never read',
      linkAllow: 'Folders their links may lead to',
    },
    hints: {
      caches: 'A tool’s cache, say, so that it is not filled again at each session.',
      noRead: 'Beside the ones Tillerly already keeps from them, as .ssh and .aws.',
      linkAllow: 'A build output moved elsewhere, say.',
    },
    none: 'None added.',
    path: 'A path for: {{list}}',
    placeholder: '~/folder',
    add: 'Add',
  },
  logs: {
    title: 'Logs',
    hint: 'What runs your sessions writes there what it does.',
  },
} as const;
