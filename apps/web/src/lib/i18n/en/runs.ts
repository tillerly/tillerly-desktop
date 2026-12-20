// The words of the runs feature, in the first language. They are the terms of CONTEXT.md: a run is
// a **session** on screen, an actor's instance a **slot**.
export const runs = {
  // What the sessions cost, on Settings › Harness: the totals follow from its model and from
  // how many tickets are worked at once.
  // What the agents of the organization cost, every session of every agent, in the detail pane of
  // Settings › Harness.
  costs: {
    title: 'Cost',
    description: 'At API prices, as the harness estimates',
    today: 'Today',
    last7Days: 'Last 7 days',
    last30Days: 'Last 30 days',
    sessionsToday_one: '{{count}} session',
    sessionsToday_other: '{{count}} sessions',
    // The bars cover the last 7 days, and the line after them every session ever.
    byActor: 'Last 7 days, by agent.',
    total: '{{amount}} since the start.',
    // A bar's name for a screen reader.
    barLabel: '{{agent}}: {{amount}}',
    actors: {
      planner: 'Planner',
      resolver: 'Resolvers',
      triage: 'Triage',
      publisher: 'Publisher',
    },
  },
  status: {
    queued: 'Queued',
    running: 'Running',
    succeeded: 'Succeeded',
    failed: 'Failed',
    cancelled: 'Cancelled',
    // A queued session with a blocked reason: it waits for the member to fix what blocks it,
    // which "Queued" would not say.
    waiting: 'Waiting',
  },
  // Why a session was queued (CONTEXT.md, Trigger): a schedule, or the member's own press — a Start
  // of the Builder included —, said as theirs on their own session and by name on a colleague's.
  trigger: {
    schedule: 'Automatic',
    manual: 'Started by you',
    manualBy: 'Started by {{name}}',
  },
  // What a session shows of itself, on its page.
  fields: {
    trigger: 'Trigger',
    harness: 'Harness',
    model: 'Model',
    // Which prompt the session ran (runs:prompt).
    prompt: 'Prompt',
    sandbox: 'Sandbox',
    started: 'Started',
    tickets: 'Tickets',
    time: 'Time',
    cost: 'Cost',
    // While it runs, its cost grows.
    costSoFar: 'Cost so far',
    // A colleague's session: whose it is.
    owner: 'Owner',
  },
  // The prompt a session ran: its owner's Custom prompt, or the actor's Default prompt (CONTEXT.md).
  prompt: {
    default: 'Default',
    // A version of its owner's Custom prompt, a link to it.
    version: '{{name}} v{{number}}',
    // Before versions, a Custom prompt's text was not kept: nothing to link to.
    firstVersion: 'Custom (first version)',
  },
  actions: {
    // Stop ends the process of a running session; Cancel takes a queued one out of the queue. Both ask
    // first: a resolver stopped halfway cannot be resumed where it was.
    stop: 'Stop',
    cancel: 'Cancel',
    stopTitle: 'Stop this session?',
    stopDescription:
      'Its process ends now. What it did so far stays on its branch and in its log; what it works on waits for a new session.',
    confirmStop: 'Stop session',
    cancelTitle: 'Cancel this session?',
    cancelDescription: 'It leaves the queue before it starts: nothing has run yet.',
    confirmCancel: 'Cancel session',
    keep: 'Keep it',
  },
  // The sessions beside one, in the sidebar.
  list: {
    ofPlan: 'Sessions of {{name}}',
    ofTicket: 'Sessions of {{name}}',
    triages: 'Triages of {{name}}',
    // An ended session: what it cost, and when it ended.
    ended: '{{cost}} · {{at}}',
  },
  // The detail pane of a session's page.
  detail: {
    label: 'Session',
    // The sidebar's list of the sessions beside the one shown.
    sessions: 'Sessions',
    // The button that opens it as a sheet on a narrow window.
    open: 'Details',
    destinations: 'Destinations',
    // What the sandbox keeps of a destination (CONTEXT.md's glossary).
    hostsLogged: 'Hosts logged. Content never.',
  },
  notices: {
    deniedTools: 'Tools denied in this session',
    deniedToolsHelp: 'If the agent needs them, allow them on Policies.',
    // A triage deleted from the Triage page: the row stays for its cost.
    removed: 'Deleted from Triage',
    removedHelp: 'Its log was deleted; its cost stays in the totals.',
  },
  log: {
    lines_one: '{{count}} line',
    lines_other: '{{count}} lines',
    // While the session is queued or running, the log follows it.
    linesLive_one: '{{count}} line · live',
    linesLive_other: '{{count}} lines · live',
    follow: 'Follow the end',
    // Which lines are shown: every one, the tool calls, or the failures.
    filter: {
      label: 'Lines shown',
      all: 'All',
      tools: 'Tool calls',
      failures: 'Failures',
    },
    // A filter that keeps no line of the log.
    noneShown: 'No line of this kind.',
    empty: 'No output yet.',
    // A log deleted (D119): the session's row stays, so the sentence says what is still on the page.
    // The retention is the organization's, or in a person's own tenant theirs (D174).
    expired: {
      organization:
        "This session's log was deleted on {{date}}, after the organization's log retention. Its status, cost and final report stay.",
      personal:
        "This session's log was deleted on {{date}}, after your log retention. Its status, cost and final report stay.",
    },
    removed:
      "This session's log was deleted on {{date}}, when its triage was deleted from the Triage page. Its status and cost stay.",
  },
  report: {
    // The harness's last message of the session.
    title: 'Final report',
  },
  // Why a resolver's session stopped or failed (D159): the last section of its page.
  stop: {
    title: 'Why it stopped',
    waiting: 'Waiting for your answer',
    answered: 'Answered: {{answer}} · {{at}}',
    answerInWork: 'Answer in Work',
    // Where a failure is fixed, on Work and on the session's page; then Resume starts the ticket
    // again.
    fix: {
      harness: 'Fix it on Settings › Harness',
      runner: 'Fix it on Settings › This machine',
      // An MCP server a session was given that did not load (D182): its credential is stored there.
      connectors: 'Fix it on Settings › Connectors',
    },
    // A failure, by its kind: what stopped the session, its Runner's words being the failure above.
    failure: {
      cancelled: 'It was cancelled.',
      timeout: "It ran out of time: the actor's timeout stopped it.",
      unknown_servers: 'Its harness loaded MCP servers this session is not given.',
      // D182: a server it was given — a connector's — was absent from its start, or could not be used.
      servers_missing:
        'MCP servers it was given did not load, so it stopped before its agent worked.',
      interrupted: 'Its machine stopped while it ran.',
      harness_missing: 'Its harness did not start on this machine.',
      no_result: 'Its harness ended without a result.',
      job_refused: 'Its machine did not start it: why is said above.',
      other: 'It failed: its machine says why above.',
    },
  },
  // The folders a session was refused that its owner may allow on their machine (D206), in the application's
  // own dialog; once all are, the ticket it stopped starts again by itself.
  folders: {
    title: 'Refused folders',
    hint: 'What you allow here, every session on this machine may use.',
    refusal: {
      link: 'A link that leads out of the folders of the session.',
      cache: 'A folder of tools, whose code may run later outside the sandbox.',
    },
    allow: 'Allow this folder',
    // Named for a screen reader by the folder it allows.
    allowNamed: 'Allow this folder: {{path}}',
    allowed: 'Allowed from the next session',
    notDone: 'Nothing was changed.',
    restarted: 'Its ticket starts again: a new session is queued.',
    // In a browser: the machine's settings are reached from the application only.
    elsewhere: 'Open this page in Tillerly Desktop on that machine to allow them.',
  },
  // A session's sandbox (D133): where its commands ran and went. A destination is a host and a port
  // they asked for, never what was sent (CONTEXT.md's glossary).
  sandbox: {
    mode: {
      confined: 'Confined',
      read_only: 'Read only',
      none: 'None',
    },
    // The destinations only counted past the 500 a session keeps.
    othersHint_one: 'and {{count}} more not kept',
    othersHint_other: 'and {{count}} more not kept',
    // The states with nothing to list, each said as what it is.
    pending: "The sandbox's summary comes when the session ends.",
    missing: 'No summary of the sandbox: the session ended before its machine sent one.',
    none: 'This session runs no command: it has no sandbox.',
    read_only: 'No network: this session reaches no host.',
    noDestination: 'Its commands reached no host.',
    show_one: 'Show the destination',
    show_other: 'Show the {{count}} destinations',
    hide_one: 'Hide the destination',
    hide_other: 'Hide the destinations',
    // Under a destination's host: when its commands last asked for it.
    last: 'Last {{at}}',
    columns: {
      destination: 'Destination',
      connections: 'Connections',
    },
    // Why the Runner's proxy refused a destination: its rule, as the agent was told it.
    refusal: {
      unreachable_host: 'a session never reaches this host',
      loopback: 'the loopback is out of reach',
      link_local: 'a link-local address, where a cloud serves its metadata',
      // Neither a registry the Runner opens to every session nor a destination of the Policy (D202).
      not_allowed: 'not a registry nor a destination of your Policy',
    },
  },
} as const;
