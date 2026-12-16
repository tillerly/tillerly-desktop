// Settings › Runner (D54, D75): the member's own Runner, the machine their sessions run on. The words
// are CONTEXT.md's: a Runner asks to be paired and prints a code, its member pairs it on this page,
// and may revoke it.
export const runner = {
  page: {
    title: 'Runner',
    description: 'One Runner per person. All your sessions run there, and only there.',
  },
  // The detail pane: the worktree chosen, and the way to pair another machine under it.
  detail: {
    open: 'Details',
    label: 'Details',
  },
  none: {
    title: 'No Runner paired',
    description: 'Your queued sessions wait until you pair one.',
  },
  // The person's own machine (D205): Tillerly pairs it, starts it and repairs it by itself.
  ready: {
    title: 'Getting this machine ready',
    description: 'Tillerly does it by itself. Your queued sessions wait.',
    again: 'Tillerly is getting this machine ready again. Your queued sessions wait.',
    openDesktop: 'Open Tillerly Desktop: This machine says where it is.',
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
    asking: 'Runner named “{{name}}”',
    askedAt: 'Asked {{ago}}',
    notAsking: 'This code is not one a Runner is asking with.',
    pair: 'Pair this Runner',
    // A Runner paired runs the member's sessions with their credentials: a code sent by somebody
    // else pairs that person's machine.
    caution:
      'Pair only a Runner you started yourself: it runs your sessions, with your credentials.',
    anotherTitle: 'Pair another machine',
    anotherDescription: 'Pairing another machine revokes {{name}}.',
  },
  // The member's Runner beside its name: "Online · paired 21 Oct 2026 · last seen 3 minutes
  // ago". Busy: a resolver whose session runs or waits for the member.
  status: {
    line: '{{presence}} · paired {{paired}} · last seen {{seen}}',
    busy: 'Resolvers busy',
    busyValue: '{{busy}} / {{resolvers}}',
    queued: 'Queued',
    version: 'Version',
    // Before its first hello, or a Runner older than the versioned wire (D117), which says none.
    noVersion: 'Not said yet',
    revoke: 'Revoke',
  },
  // The slots of the member's Runner: the rows of Work's Agents.
  slots: {
    title: 'Slots',
  },
  // What the page warns of under the member's Runner.
  // In Tillerly Desktop (D180): the application pairs this machine and starts its Runner, so the page
  // names This machine.
  desktop: {
    pairsItself: 'This machine pairs itself once you’re signed in.',
    startFromHere: 'Start it from This machine.',
    openThisMachine: 'Open This machine',
  },
  paired: {
    offline: 'Your queued sessions wait for it: start it on {{name}}.',
    // Refused at its hello (D117): the Runner printed the same, and ended. The application updated
    // brings its Runner updated (D187).
    outdated:
      '{{name}} is too old for this control plane, and stopped: your queued sessions wait for it.',
    update: 'Update Tillerly Desktop there, then open it again.',
    // In a browser (D187): Tillerly Desktop starts the Runner of its machine.
    openDesktop: 'Open Tillerly Desktop there: it starts its Runner.',
  },
  presence: {
    online: 'Online',
    connecting: 'Connecting',
    offline: 'Offline',
  },
  // Pairing another machine revokes this one (D6), and a revocation stops what it runs.
  confirm: {
    revokeTitle: 'Revoke {{name}}?',
    anotherTitle: 'Pair this Runner?',
    anotherDescription: 'Pairing it revokes {{name}}.',
    stops_zero: 'It runs no session now.',
    stops_one: 'Its running session is stopped.',
    stops_other: 'Its {{count}} running sessions are stopped.',
    revoke: 'Revoke',
    another: 'Pair this Runner',
  },
  // The worktrees of the member's Runner (D84): the working copies of their tickets on its
  // machine, which it never deletes on its own. "Not pushed": on no branch of the code host, as the
  // clone last fetched it — a listing fetches nothing.
  worktrees: {
    title: 'Worktrees on this machine',
    refresh: 'Refresh',
    // A worktree's state in one word, on its row; its detail says it whole.
    summary: {
      removing: 'Deleting',
      inUse: 'In use',
      unread: 'Not read',
      changed: 'Changed',
      clean: 'Clean',
    },
    // The worktree chosen, in the detail pane. Delete asks first, saying what is lost.
    detail: {
      heading: 'Worktree · {{ticket}}',
      choose: 'Choose a worktree to see its state.',
      project: 'Project',
      branch: 'Branch',
      state: 'Git state',
      changed: 'Last commit',
      layout: 'Layout',
      inUse: 'A session is queued or running here: it can be deleted once the session ends.',
      open: 'Open the ticket',
      delete: 'Delete the worktree',
    },
    // A worktree of the layout before the slots' folders (D86), kept for its owner to finish or
    // delete.
    oldLayout: 'Old layout',
    noProject: 'Not a project of yours',
    listed_one: 'Listed {{when}} · {{count}} worktree',
    listed_other: 'Listed {{when}} · {{count}} worktrees',
    state: {
      inUse: 'Session queued or running',
      // Its state is read again when the session in its slot ends.
      busy: 'Not read: a session runs in its slot',
      unread: 'Not read: git could not read it',
      uncommitted: 'Changes not committed',
      notPushed_one: '{{count}} commit not pushed',
      notPushed_other: '{{count}} commits not pushed',
      clean: 'Clean',
    },
    confirm: {
      title: 'Delete the worktree of {{ticket}}?',
      unread: 'Its git state was not read: any work not pushed is lost.',
      both_one: 'Its changes not committed and its commit not pushed are lost.',
      both_other: 'Its changes not committed and its {{count}} commits not pushed are lost.',
      uncommitted: 'Its changes not committed are lost.',
      notPushed_one: 'Its commit not pushed is lost.',
      notPushed_other: 'Its {{count}} commits not pushed are lost.',
      safe: 'Its work is on the code host: a session makes it again from its branch.',
      // A detached worktree is on no branch to make it again from.
      safeDetached: 'Its work is on the code host.',
      delete: 'Delete',
    },
    // A deletion the Runner did not answer within a minute: it may not have heard it.
    removalSilent: 'Your Runner did not answer: try again.',
    empty: {
      notListed: 'Not listed yet: your Runner lists them once it is connected.',
      none: 'No worktree on this machine.',
    },
    runner: {
      connecting: 'Your Runner is connecting: it lists its worktrees once it is online.',
      connectingListed:
        'Your Runner is connecting: these are its worktrees as it last listed them.',
      offline: 'Your Runner is not connected: these are its worktrees as it last listed them.',
      none: 'Pair a Runner to see its worktrees.',
      silent: 'Your Runner did not answer: try again.',
    },
  },
} as const;
