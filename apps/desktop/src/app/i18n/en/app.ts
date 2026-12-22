// The words of the Runner app (D157), English first: its menu, its questions and its window. The terms
// are CONTEXT.md's — Runner, session, Runner app, control plane — and the window and the main process
// read this one bundle, so the menu and the window say a state the same way.
export const app = {
  // The launchers': what Spotlight and the applications' menu list.
  launcher: {
    name: 'Tillerly Desktop',
    comment: 'Your agents, on this machine',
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
    // What runs the sessions stayed silent for a minute: Tillerly repairs it, and says so (D205).
    repairing: 'Tillerly is getting this machine ready again…',
    failed: 'Tillerly can’t run sessions',
  },
  // Why this machine can't run sessions, under the line above: what runs them is never named, since
  // nobody runs it.
  why: {
    refused: 'Tillerly did not accept this machine: {{reason}}.',
    unanswered: 'it did not answer',
    command: 'What runs them on this machine could not be started.',
    ends: 'What runs them on this machine stops as soon as it starts. The logs say why.',
    silent: 'What runs them on this machine does not answer. The logs say why.',
  },
  // Where it is paired, and its version: the menu's second line.
  where: '{{host}} · Tillerly {{version}}',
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
    // A job waits for this machine's confirmation: its window, closed, opened again (D220).
    confirm: 'Confirm on this machine ({{count}})',
    pair: 'Pair this machine…',
    failed: 'The last command failed: see Settings › This machine',
    // Show the logs, which the system did not open: what it said.
    logsNotOpened: 'The logs did not open: {{reason}}',
    // This machine's API did not start: Open Tillerly shows why.
    startFailed: 'Tillerly could not start',
    openTillerly: 'Open Tillerly',
    // Quitting the app leaves the Runner as it is: the service runs it, not the app.
    quit: 'Quit (your agents keep working)',
  },
  // What is asked before an action while sessions run: they fail, as Ctrl+C fails them; the
  // queued ones wait for the Runner.
  confirm: {
    cancel: 'Cancel',
    fail_one: '1 session will fail. Queued ones wait.',
    fail_other: '{{count}} sessions will fail. Queued ones wait.',
    failNamed_one: '1 session ({{keys}}) will fail. Queued ones wait.',
    failNamed_other: '{{count}} sessions ({{keys}}) will fail. Queued ones wait.',
    stop: { title: 'Stop what runs your sessions?', button: 'Stop' },
    // Stop now (D204): the sessions end, and the pause holds the others.
    stop_now: {
      title: 'Stop your sessions now?',
      detail_one: 'The session running stops. No other starts until you resume.',
      detail_other: 'The {{count}} sessions running stop. No other starts until you resume.',
      button: 'Stop now',
    },
    restart: { title: 'Restart what runs your sessions?', button: 'Restart' },
    // Restart to update while sessions run: installing restarts the Runner's service on the new
    // version.
    update: {
      title_one: '1 session is running. Updating stops it.',
      title_other: '{{count}} sessions are running. Updating stops them.',
      button: 'Update anyway',
      cancel: 'Wait',
    },
    // It forgets its pairing: the application pairs it again and approves it (D180).
    pair_again: {
      title: 'Pair this machine again?',
      detail: 'What runs your sessions stops and forgets its pairing; Tillerly pairs it again.',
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
      unknown: 'Your sessions run on another machine.',
      button: 'Move them here',
      cancel: 'Keep them there',
    },
    // The Intel build started on Apple silicon (D233): Rosetta translates it, and every click of the
    // window waits. Asked at each start; Enter keeps this one.
    translated: {
      title: 'This Tillerly is made for Intel Macs',
      detail:
        'Your Mac has Apple silicon, so Tillerly runs translated and its window is slow. Download the Apple silicon version (the file ending in arm64.dmg) and install it in place of this one.',
      button: 'Download',
      cancel: 'Not now',
    },
  },
  // What is asked before a change of the machine (D206), in a dialog the page cannot press: what it
  // changes, named whole, and what follows. A variable by its name, never its value.
  change: {
    add_cache: {
      title: 'Let your sessions write in {{subject}}?',
      detail:
        'Every session on this machine can then change what is there. A program kept there may run later, outside the sandbox.',
      button: 'Allow writing',
    },
    allow_link: {
      title: 'Let your sessions follow links into {{subject}}?',
      detail: 'A link in the folder of a session may then lead its commands there.',
      button: 'Allow links',
    },
    remove_no_read: {
      title: 'Let your sessions read {{subject}}?',
      detail: 'This machine keeps it from them now.',
      button: 'Allow reading',
    },
    set_harness_path: {
      title: 'Run your sessions with {{subject}}?',
      detail: 'Every session on this machine starts this program, with your login.',
      button: 'Use it',
    },
    unset_harness_path: {
      title: 'Look up {{subject}} again?',
      detail: 'Your sessions start the one found on this machine, in place of the path you set.',
      button: 'Look it up',
    },
    set_variable: {
      title: 'Give {{subject}} to your sessions?',
      detail: 'Every session gets its value, and so does what runs them, outside the sandbox.',
      button: 'Give it',
    },
    remove_variable: {
      title: 'Remove {{subject}}?',
      detail: 'What runs your sessions starts again without it.',
      button: 'Remove',
    },
  },
  // A link a session was refused, allowed from its page (D206), that leads to no folder any more.
  link: {
    nowhere: 'That link is gone from this machine, or no longer leads to a folder.',
  },
  // A change of this machine asked while another is under way, refused before anything is asked.
  changeUnderWay: 'Another change of this machine is under way: try again once it is done.',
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
      body: 'Open its ticket to fix the build.',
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
  // The window of a Machine confirmation, the application's own (D160).
  window: {
    // A job whose member's Policy runs what this machine has not confirmed (D160): every line at
    // once; refused, a command stays in the sandbox and a secret's session does not start.
    confirm: {
      title: 'Confirm on this machine',
      session: 'Waiting to start',
      sessionOf: '{{keys}} · waiting to start',
      // Why the lines are asked (CONFIRMATION_INTRO): a line of the member's Policy, or a command the
      // member allowed in a Permission request during the session (D154) — no rule holds it.
      intro: {
        policy:
          'Your Policy lets these out of the sandbox. This machine has not confirmed them yet.',
        permission_request:
          'You allowed this in a Permission request of the session. This machine has not confirmed it yet.',
      },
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
      notTaken: 'Your answer was not taken. Try again.',
    },
  },
};
