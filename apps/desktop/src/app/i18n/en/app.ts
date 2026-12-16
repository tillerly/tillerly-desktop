// The words of the Runner app (D157), English first: its menu, its questions and its window. The terms
// are CONTEXT.md's — Runner, session, Runner app, control plane — and the window and the main process
// read this one bundle, so the menu and the window say a state the same way.
export const app = {
  // The launchers': what Spotlight and the applications' menu list.
  launcher: {
    name: 'Tillerly Runner',
    comment: 'Start, stop and update your Tillerly Runner',
  },
  // The line that says where the Runner is: the menu's first, the window's state bar.
  phase: {
    online: 'Online · {{name}}',
    connecting: 'Connecting…',
    // The Runner tries again every few seconds by itself (RA-a): nothing to do but wait.
    offline: 'Cannot reach {{host}} · trying again',
    not_paired: 'Not paired',
    revoked: 'Revoked: pair this machine again',
    // A stopped Runner takes no session; the member's queued ones wait for it.
    stopped: 'Stopped · queued sessions wait',
    starting: 'Starting…',
    stopping: 'Stopping…',
    restarting: 'Restarting…',
    saving: 'Saving…',
    pairing: 'Pairing…',
    unpairing: 'Forgetting the pairing…',
    // With this machine's own API (D205): nothing of a Runner is said, only whether it is ready.
    getting_ready: 'Getting ready…',
    failed: 'Tillerly can’t run sessions',
  },
  // Why this machine can't run sessions, under the line above: what runs them is never named, since
  // nobody runs it.
  why: {
    refused: 'Tillerly did not accept this machine: {{reason}}.',
    unanswered: 'it did not answer',
    failed: 'What runs them on this machine could not be started.',
    ends: 'What runs them on this machine stops as soon as it starts. The logs say why.',
    silent: 'What runs them on this machine does not answer. The logs say why.',
  },
  // Where it is paired, and its version: the menu's second line.
  where: '{{host}} · Runner {{version}}',
  // The sessions it runs, by the keys of their tickets when they have some (none for a triage or a
  // plan).
  sessions_one: '1 session',
  sessions_other: '{{count}} sessions',
  sessionsNamed: '{{sessions}}: {{keys}}',
  // Whose work they are, by their tenants' names (D175): "Personal" or an organization's.
  sessionsIn: '{{sessions}} · {{tenants}}',
  actions: {
    start: 'Start',
    stop: 'Stop',
    restart: 'Restart',
    // This machine failed (D205).
    try_again: 'Try again',
    show_logs: 'Show the logs',
    // The person's sessions (D204): the words the dashboard's menu says.
    pause: 'Pause',
    resume: 'Resume',
    stop_now: 'Stop now…',
    // Tillerly Desktop's update: the words the dashboard's banner says.
    download_update: 'Download',
    retry_update: 'Try again',
    restart_to_update: 'Restart to update',
  },
  // The person's sessions paused (D204), in place of where the Runner is while it is online.
  pause: {
    paused: 'Paused · no session starts',
    finishing_one: 'Paused · 1 session finishing',
    finishing_other: 'Paused · {{count}} sessions finishing',
    notTaken: 'Tillerly did not take your choice: your sessions are as they were. Try again.',
  },
  // Where Tillerly Desktop's update is, as the dashboard's banner says it.
  update: {
    available: 'Tillerly {{version}} is available.',
    downloading: 'Downloading Tillerly {{version}}… {{percent}}%',
    ready: 'Tillerly {{version}} is ready.',
    failed: 'The download did not finish.',
  },
  menu: {
    pair: 'Pair this machine…',
    failed: 'The last command failed: see Settings of this machine',
    // This machine's API did not start: Open Tillerly shows why.
    startFailed: 'Tillerly could not start',
    openTillerly: 'Open Tillerly',
    openDashboard: 'Open in the dashboard',
    runner: 'Runner',
    harness: 'Harness',
    policies: 'Policies',
    settings: 'Settings of this machine…',
    // Quitting the app leaves the Runner as it is: the service runs it, not the app.
    quit: 'Quit (the Runner keeps running)',
  },
  // What is asked before an action while sessions run: they fail, as Ctrl+C fails them; the
  // queued ones wait for the Runner.
  confirm: {
    cancel: 'Cancel',
    fail_one: '1 session will fail. Queued ones wait.',
    fail_other: '{{count}} sessions will fail. Queued ones wait.',
    failNamed_one: '1 session ({{keys}}) will fail. Queued ones wait.',
    failNamed_other: '{{count}} sessions ({{keys}}) will fail. Queued ones wait.',
    stop: { title: 'Stop the Runner?', button: 'Stop' },
    // Stop now (D204): the sessions end, and the pause holds the others.
    stop_now: {
      title: 'Stop your sessions now?',
      detail_one: 'The session running stops. No other starts until you resume.',
      detail_other: 'The {{count}} sessions running stop. No other starts until you resume.',
      button: 'Stop now',
    },
    restart: { title: 'Restart the Runner?', button: 'Restart' },
    // Restart to update while sessions run: installing restarts the Runner's service on the new
    // version.
    update: {
      title_one: '1 session is running. Updating stops it.',
      title_other: '{{count}} sessions are running. Updating stops them.',
      button: 'Update anyway',
      cancel: 'Wait',
    },
    save: { title: 'Save, and restart the Runner?', button: 'Save' },
    // It forgets its pairing: the application pairs it again and approves it (D180).
    pair_again: {
      title: 'Pair this machine again?',
      detail: 'The Runner stops and forgets its pairing; Tillerly pairs it again.',
      button: 'Pair again',
    },
    // The approval refused while another machine of the person's runs their Runner (D180): a
    // native dialog asks whether the sessions move here. Enter keeps them there.
    another_machine: {
      title: 'Move your sessions here?',
      running_zero: 'Nothing runs on {{machine}} now.',
      running_one: 'The session running on {{machine}} stops.',
      running_other: 'The {{count}} sessions running on {{machine}} stop.',
      seen: '{{machine}} was last seen {{when}}.',
      neverSeen: '{{machine}} was never seen online.',
      unknown: 'Your Runner is paired on another machine.',
      button: 'Move them here',
      cancel: 'Keep them there',
    },
  },
  // What waits for the member, told by their machine (D158): by kind, the ticket's key in the
  // title when the notification names one; the body is the item's words when the control plane sends
  // them, else the kind's.
  notification: {
    // A notification's title with whose work it is (D175): a person's app hears every tenant of
    // theirs.
    inTenant: '{{title}} · {{tenant}}',
    human_action: {
      titled: '{{key}} needs you',
      untitled: 'Something needs you',
      body: 'Open it on Work.',
    },
    build_failed: {
      titled: '{{key}}: the build failed',
      untitled: 'A build failed',
      body: 'Fix the build from Work.',
    },
    pull_request_opened: {
      titled: '{{key}}: pull request opened',
      untitled: 'A pull request opened',
      body: 'Review it from Work.',
    },
    session_failed: {
      titled: '{{key}}: a session failed',
      untitled: 'A session failed',
      body: 'Open it to see why.',
    },
    // A session asks its member for what its Policy does not allow (D154): never muted (D161). The
    // body names what it asks when the control plane sends it; the dialog of the dashboard answers it.
    permission_request: {
      titled: '{{key}}: a session asks for permission',
      untitled: 'A session asks for permission',
      body: 'Open Tillerly to answer it.',
    },
    // What waits for the member when the app's stream opens (D161): their open human actions
    // and Permission requests, counted — never a ticket. Its click opens Work.
    waiting: {
      titled: '{{key}}: things wait for you',
      untitled_one: '{{count}} thing waits for you',
      untitled_other: '{{count}} things wait for you',
      body: 'Open Work to see them.',
    },
  },
  window: {
    title: 'Tillerly Runner',
    // A job whose member's Policy runs what this machine has not confirmed (D160): every line at
    // once; refused, a command stays in the sandbox and a secret's session does not start.
    confirm: {
      title: 'Confirm on this machine',
      session: 'Waiting to start',
      sessionOf: '{{keys}} · waiting to start',
      intro: 'Your Policy lets these out of the sandbox. This machine has not confirmed them yet.',
      // Paired again since (D160, D205): what it asks may have been confirmed before.
      again: 'Tillerly set this machine up again, so it asks again what you had confirmed.',
      command: 'Command',
      secret: 'Secret',
      // A command secret's line: the variable its command fills, then the command.
      secretLine: '${{variable}} ← {{command}}',
      // The warning of a command run outside the sandbox (D153): no protection of it holds.
      warning: 'Outside the sandbox a command reaches every file and every host of your machine.',
      refuse: 'Refuse',
      confirm: 'Confirm',
      // The Runner did not take the answer, the job still waiting: its answers are offered again.
      notTaken: 'The Runner did not take your answer. Try again.',
    },
    settingsTitle: 'Settings of this machine',
    // Where Linux has no keyring (basic_text, D180): the sign-in is kept in memory only.
    keeping: {
      memory:
        'This machine has no keyring: Tillerly keeps your sign-in until it quits, and you sign in again at each start.',
    },
    // A command of the Runner refused: what it said, and the command to try in a terminal.
    failure: {
      title: 'The last command failed',
      command: 'To try it in a terminal:',
      copy: 'Copy the command',
    },
    machine: {
      title: 'This machine',
      label: 'This machine',
      paired: '{{name}} · paired with {{host}}',
      notPaired: '{{name}} · not paired',
      pairedOn: 'Paired on {{date}} · Runner {{version}}',
      version: 'Runner {{version}}',
      data: 'Data in {{dir}}',
      pairAgain: 'Pair again…',
    },
    // The variables the member's sessions get beyond PATH: by name, a value never shown.
    environment: {
      title: 'Environment of the sessions',
      description: 'What your Runner gives its sessions beyond PATH. Values are never shown.',
      empty: 'No variable: your sessions get PATH and the language only.',
      // Its variables are its service's (service env): a service installed first.
      notInstalled: 'You can add a variable once this machine is ready.',
      hidden: '••••••••',
      add: 'Add a variable',
      change: 'Change',
      remove: 'Remove',
      undo: 'Undo',
      // Each row's actions, named for a screen reader by the variable they act on.
      changeNamed: 'Change {{name}}',
      removeNamed: 'Remove {{name}}',
      undoNamed: 'Undo the change of {{name}}',
      invalidValue: 'At most 4,096 characters, on one line',
      name: 'Name',
      value: 'Value',
      added: 'Added',
      changed: 'Changed',
      removed: 'Removed',
      addTitle: 'Add a variable',
      changeTitle: 'Change {{name}}',
      changeDescription: 'Type its new value: the one it has is never shown.',
      addDescription: 'Your Runner gives it to every session it runs.',
      confirmAdd: 'Add',
      confirmChange: 'Change',
      cancel: 'Cancel',
      invalidName: 'Letters, digits and _, not starting with a digit',
      taken: 'Already a variable: change it instead',
      // The service's own, and those that change how Node runs the Runner's commands (settableNameSchema).
      reserved: 'Your Runner sets this one itself: choose another name',
      emptyValue: 'Type a value',
      // Saving writes the service again (service env), which restarts the Runner.
      restarts: 'Saving restarts the Runner.',
      save: 'Save',
      discard: 'Discard',
    },
    // Each kind shown or muted, kept by the control plane for the member — the same on each of
    // their machines — and applied at once (D161). A Permission request is never muted.
    notifications: {
      title: 'Notifications',
      description: 'What your machines tell you. The same on each of them.',
      kinds: {
        human_action: 'Needs you (human actions)',
        build_failed: 'Build failed',
        pull_request_opened: 'Pull request opened',
        session_failed: 'Session failed',
        permission_request: 'Permission requests',
      },
      locked: 'A session waits for your answer',
      // Why the boxes are off, or a change was not kept.
      problems: {
        not_paired: 'Pair this machine to choose its notifications.',
        unreachable: 'Cannot reach your control plane: trying again.',
        not_saved: 'Your change was not saved: your control plane did not answer.',
      },
    },
    // What this machine lets out of the sandbox (D160): each line removed is asked again at the
    // next session that needs it.
    confirmed: {
      title: 'Confirmed on this machine',
      description: 'What this machine lets out of the sandbox.',
      none: 'No command confirmed: each is asked at the first session that needs it.',
      // Paired again since (D160): a new pairing keeps nothing of what was confirmed.
      again:
        'Tillerly set this machine up again: any command you had confirmed is asked again at the first session that needs it.',
      remove: 'Remove',
      removeLabel: 'Remove {{command}}',
    },
    logs: {
      title: 'Logs',
      none: 'No log yet: the service writes one once it is installed.',
      show: 'Show the logs',
    },
    // Not paired, or revoked: the app runs the Runner to be paired, then installs its service.
    pairing: {
      title: 'Pair this machine',
      description:
        'Your Runner runs the sessions of your tickets on this machine. Tillerly pairs it with your account once you are signed in.',
      name: 'Name',
      pair: 'Pair',
      asking: 'Asking {{host}} for a code…',
      code: 'Code',
      cancel: 'Cancel',
      // What the pairing says now that the application approves it itself (D180): sign in first;
      // under way; the person kept their sessions on their other machine (the 409's No); refused, with
      // the control plane's reason.
      notice: {
        sign_in: 'Sign in to Tillerly to pair this machine.',
        pairing: 'Pairing this machine…',
        declined: 'Your sessions stay on {{machine}}. This machine has no Runner.',
        refused: 'This machine could not be paired: {{reason}}.',
      },
      openTillerly: 'Open Tillerly',
      tryAgain: 'Try again',
      // The reason of a refusal when the control plane did not answer.
      unreachable: 'the control plane did not answer',
      revoked: 'This machine was revoked on the dashboard: pair it again.',
    },
  },
};
