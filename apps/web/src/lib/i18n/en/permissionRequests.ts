// The words of the Permission requests (D154, PO-b2), in the first language: what a session of the
// member's asks beyond their Policy, and their answer — once, for this session, always, deny.
export const permissionRequests = {
  dialog: {
    title: 'A session asks for permission',
    // One request at a time, the oldest first.
    position: '{{index}} of {{count}}',
    // The session that asks: its slot ("Resolver 2"), its tickets, how long it has waited.
    session: '{{slot}} · asked {{when}}',
    sessionWithTickets: '{{slot}} · {{tickets}} · asked {{when}}',
  },
  // What it asks, by kind: the line before its target, whole.
  asks: {
    command: 'Run outside the sandbox:',
    tool: 'Use the tool:',
    destination: 'Reach:',
    // A tool's arguments, as the harness gave them.
    arguments: 'With',
    // Outside the sandbox no protection of the sandbox holds; the member's answer is the guard.
    commandWarning:
      'Outside the sandbox this command reaches every file and every host of your machine.',
    // A command allowed here is confirmed on the machine too (D160).
    machine: 'Allowed here, it is still confirmed on your machine before it runs.',
  },
  // What Always writes: a rule of the member's Policy for the session's agent.
  always: {
    command: 'Always adds a rule to your Policy: the {{agent}} runs exactly this command.',
    tool: 'Always adds a rule to your Policy: the {{agent}} uses this tool.',
    destination: 'Always adds a rule to your Policy: the {{agent}} reaches this host and port.',
    // Always never applies to this request: a command with an operator, a tool of no connector of
    // theirs, an agent that runs no command.
    notOffered: 'Your Policy cannot keep this one: allow it once or for this session.',
  },
  agents: {
    triage: 'Triage',
    resolver: 'Resolver',
    planner: 'Planner',
    publisher: 'Publisher',
  },
  answers: {
    deny: 'Deny',
    later: 'Later',
    once: 'Once',
    session: 'This session',
    always: 'Always',
  },
  // The toast after an answer.
  answered: {
    once: 'Allowed once.',
    session: 'Allowed for this session.',
    always: 'Allowed always: the rule is in your Policy.',
    deny: 'Denied for this session.',
    confirmOnMachine: 'Confirm it on your machine, where Tillerly asks.',
  },
  // The sidebar's line, under the Runner, while something waits.
  line: {
    label: 'Permission requests',
    open_one: '{{count}} Permission request waits for you: answer it',
    open_other: '{{count}} Permission requests wait for you: answer them',
  },
  // A session's requests on its page.
  run: {
    title: 'Permission requests',
    // None, or a teammate's session: it asks its own member, never the viewer.
    none: 'Nothing asked of you.',
    asked: 'Asked {{when}}',
    answer: 'Answer',
    // Every command a session asks is one outside the sandbox: the word alone, in a narrow pane.
    kinds: {
      command: 'Command',
      tool: 'Tool',
      destination: 'Destination',
    },
    states: {
      pending: 'Waiting for you',
      once: 'Allowed once',
      session: 'Allowed for the session',
      always: 'Allowed always',
      denied: 'Denied',
      closed: 'Closed unanswered',
    },
  },
} as const;
