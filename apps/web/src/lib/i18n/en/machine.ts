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
    open_confirmation: 'Confirm on this machine',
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
    hint: 'What your sessions get beyond PATH. Values are never shown, and each change restarts what runs your sessions.',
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
      // The two reasons a name is refused, each said as it is (the bridge's unrecordedNameSchema,
      // startNeutralNameSchema): PATH, LANG, NODE_EXTRA_CA_CERTS and the data folder are the service's
      // own; NODE_OPTIONS, LD_*, DYLD_*, ELECTRON_*, npm's settings, a shell's, Python's, Perl's, Ruby's and
      // the JVM's start options change how what runs the sessions starts (D225).
      recorded: 'Tillerly sets this one itself: choose another name.',
      startChanging: 'It changes how each command of your sessions starts: choose another name.',
      taken: 'Already a variable: change it instead.',
    },
    dialog: {
      // Why a name a command secret may not take is taken here (D153, D176): the Policy is the control
      // plane's, sent to every machine; a variable is the person's, set on this one.
      add: {
        title: 'Add a variable',
        description:
          'Every session on this machine gets it, even a name a Policy may not set, such as HTTPS_PROXY: a variable here stays on this machine, while a Policy reaches every machine it is sent to. Tillerly asks you to confirm it.',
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
    // By the tenant shown (NOTIFICATIONS_HINT): the mutes are the person's, the same on every machine of
    // theirs; on their own, they have this one.
    hint: {
      organization: 'What your machines tell you. The same on each of them.',
      personal: 'What this machine tells you.',
    },
    kinds: {
      human_action: 'Needs you',
      build_failed: 'Build failed',
      pull_request_opened: 'Pull request opened',
      session_failed: 'Session failed',
      permission_request: 'Permission requests',
    },
    // What each kind tells, beside it (notification.mapper.ts of the API): a resolver's session that
    // stopped or failed is a human action; Session failed is another agent's, off until turned on (D161).
    covers: {
      human_action: 'A session stopped and waits for you.',
      build_failed: 'A build failed on the pull request of one of your tickets.',
      pull_request_opened: 'A resolver opened the pull request of one of your tickets.',
      session_failed:
        'A session of the planner, the triage or the publisher ended in error. Off until you turn it on.',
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
      // Each list counted in its heading's words (titles).
      caches_one: '{{count}} folder they may write',
      caches_other: '{{count}} folders they may write',
      noRead_one: '{{count}} folder they never read',
      noRead_other: '{{count}} folders they never read',
      linkAllow_one: '{{count}} folder their links may lead to',
      linkAllow_other: '{{count}} folders their links may lead to',
    },
    titles: {
      caches: 'Folders they may write',
      noRead: 'Folders they never read',
      linkAllow: 'Folders their links may lead to',
    },
    hints: {
      caches: 'A tool’s cache, say, so that it is not filled again at each session.',
      noRead: 'Besides the ones Tillerly never lets them read, such as ~/.ssh and ~/.aws.',
      linkAllow: 'A build output moved elsewhere, say.',
    },
    none: 'None added.',
    path: 'A path for: {{list}}',
    placeholder: '~/folder',
    add: 'Add',
    // Why a folder typed is not taken (FOLDER_REFUSAL): said under its field, never Add greyed alone.
    refused: {
      wholeHome: 'Add a folder inside your home, never your home itself.',
      notAPath: 'Write the whole path: from /, or from your home as ~/folder.',
    },
  },
  logs: {
    title: 'Logs',
    hint: 'What Tillerly writes there as it runs your sessions.',
    // Where the logs are no file (systemd's journal): the command that reads them, in place of the button.
    command: 'Read them in a terminal:',
    // Show the logs, which the system did not open: what it said.
    notOpened: 'The logs did not open: {{reason}}',
  },
  // A job waits for this machine's confirmation, its window closed (D160, D220): opened again from here.
  confirmation: {
    waiting_one: 'A session waits for you to confirm what it runs on this machine.',
    waiting_other: '{{count}} sessions wait for you to confirm what they run on this machine.',
    open: 'Confirm on this machine',
  },
} as const;
