// Settings › This machine (D54, D206): the person's own machine, where their sessions run. The words are
// CONTEXT.md's; with a service shared by an organization, a Runner asks to be paired and prints a code,
// its member pairs it on this page, and may revoke it.
export const runner = {
  page: {
    title: 'This machine',
    description: 'Where your sessions run, and what your agents may do there.',
  },
  // Whether the machine is ready (D205), paused (D204) or unable to run sessions, and the sessions with it.
  head: {
    ready: 'Ready',
    running_one: 'Ready · {{count}} session running',
    running_other: 'Ready · {{count}} sessions running',
    paused: 'Paused',
    finishing_one: 'Paused · {{count}} session finishing',
    finishing_other: 'Paused · {{count}} sessions finishing',
    waiting_one: 'Paused · {{count}} session waiting',
    waiting_other: 'Paused · {{count}} sessions waiting',
    gettingReady: 'Getting ready…',
    // What runs the sessions stayed silent for a minute: Tillerly repairs it (D205).
    repairing: 'Tillerly is getting this machine ready again…',
    failed: 'Tillerly can’t run sessions',
    connecting: 'Connecting…',
    offline: 'Offline',
    notPaired: 'Not paired',
    revoked: 'Revoked',
    stopped: 'Stopped · queued sessions wait',
    starting: 'Starting…',
    stopping: 'Stopping…',
    restarting: 'Restarting…',
    saving: 'Saving…',
    pairing: 'Pairing…',
    unpairing: 'Forgetting the pairing…',
    // The machine's name, and the application's version.
    named: '{{name}} · Tillerly {{version}}',
  },
  // In a browser: the machine's settings are reached from the application only.
  elsewhere: 'Open Tillerly Desktop on that machine to change its settings.',
  none: {
    title: 'No machine paired',
    description: 'Your queued sessions wait until you pair one.',
  },
  // The person's own machine (D205): Tillerly pairs it, starts it and repairs it by itself.
  ready: {
    title: 'Getting this machine ready',
    description: 'Tillerly does it by itself. Your queued sessions wait.',
    again: 'Tillerly is getting this machine ready again. Your queued sessions wait.',
    openDesktop: 'Open Tillerly Desktop: this page says there where it is.',
  },
  // A machine pairs itself once Tillerly Desktop is signed in there (D185, D187): the page says so, in a
  // browser as in the application. The code stays for a Runner started from a checkout, which prints one.
  pairing: {
    openDesktop:
      'On the machine your sessions should run on, open Tillerly Desktop and sign in: it pairs that machine by itself.',
    // Pair another machine: no download link until an installer is published.
    pairsAnother:
      'On the other machine, open Tillerly Desktop and sign in: it pairs that machine by itself.',
    code: 'Code',
    // The name is the one the Runner gives itself, which whoever starts one chooses: said as
    // its name, not as a fact about the machine. When it asked is the sign that it is the one just
    // started.
    asking: 'Machine named “{{name}}”',
    askedAt: 'Asked {{ago}}',
    notAsking: 'This code is not one a machine is asking with.',
    // Beside the code, never the name of the application's own Pair this machine, on the same page.
    pair: 'Pair with this code',
    // A Runner paired runs the member's sessions with their credentials: a code sent by somebody
    // else pairs that person's machine.
    caution:
      'Pair only a machine where you started Tillerly yourself: it runs your sessions, with your credentials.',
    anotherTitle: 'Pair another machine',
    anotherDescription: 'Pairing another machine revokes {{name}}.',
  },
  // Revoke, in the machine's head.
  status: {
    revoke: 'Revoke',
  },
  paired: {
    offline: 'Your queued sessions wait for {{name}}.',
    // Refused at its hello (D117): the Runner printed the same, and ended. The application updated
    // brings its Runner updated (D187).
    outdated:
      '{{name}} is too old for this control plane, and stopped: your queued sessions wait for it.',
    update: 'Update Tillerly Desktop there, then open it again.',
    // In a browser (D187): Tillerly Desktop starts the Runner of its machine.
    openDesktop: 'Open Tillerly Desktop there.',
    seen: 'Last seen {{seen}}.',
  },
  // Pairing another machine revokes this one (D6), and a revocation stops what it runs.
  confirm: {
    revokeTitle: 'Revoke {{name}}?',
    anotherTitle: 'Pair this machine?',
    anotherDescription: 'Pairing it revokes {{name}}.',
    stops_zero: 'It runs no session now.',
    stops_one: 'Its running session is stopped.',
    stops_other: 'Its {{count}} running sessions are stopped.',
    revoke: 'Revoke',
    another: 'Pair this machine',
  },
} as const;
