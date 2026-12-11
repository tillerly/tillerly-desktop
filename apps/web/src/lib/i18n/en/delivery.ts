// The words of the delivery feature, in the first language. They are the terms of CONTEXT.md.
export const delivery = {
  work: {
    title: 'Work',
    // The header's count: the open human actions.
    needYou_one: '{{count}} needs you',
    needYou_other: '{{count}} need you',
  },
  // Between the parts of a row's line: the ticket and who asks.
  separator: ' · ',
  needsYou: {
    title: 'Needs you',
    showDone: 'Show done',
    empty: 'Nothing waits for you.',
  },
  done: {
    title: 'Done',
    empty: 'Nothing done yet.',
  },
  // Who added a human action. "Dashboard" is the service itself, for the items no agent added
  // (a plan's "remove the link" items).
  author: {
    triage: 'Triage',
    dashboard: 'Dashboard',
  },
  // A resolver slot, as the sidebar and the slot page name it.
  resolver: 'Resolver {{slot}}',
  pullRequest: 'PR #{{id}}',
  // The human action chosen, in the detail pane.
  detail: {
    // The pane's name, and the button that opens it as a sheet on a narrow window.
    label: 'Details',
    asks: '{{who}} asks',
    // The primary action, by what the item names.
    openPullRequest: 'Open PR',
    copyMessage: 'Copy the message',
    copied: 'Message copied',
    openSession: 'Open the session',
    // Ticking it closes the item; the toast offers to open it again.
    markAsDone: 'Mark as done',
    markedDone: 'Done: {{title}}',
    undo: 'Undo',
  },
  // A resolver's session that stopped (D159): answered here, never on the ticket's tracker.
  stop: {
    asked_one: '{{who}} stopped: {{count}} question',
    asked_other: '{{who}} stopped: {{count}} questions',
    answered: '{{who}} stopped: answered',
    failed: '{{who}} could not go on',
    // Answering resumes the ticket at once, on the resolver that holds it.
    answerAndResume: 'Answer and resume',
    answering: 'Answering…',
    resumes: 'Answered: {{key}} resumes',
    answer: 'Answered: {{answer}}',
    // Where a failure is fixed; then Resume starts the ticket again.
    fixHarness: 'Fix it on Settings › Harness',
    fixRunner: 'Fix it on Settings › Runner',
    // An MCP server a session was given that did not load (D182): its credential is stored there.
    fixConnectors: 'Fix it on Settings › Connectors',
    resume: 'Resume',
    resumed: '{{key}} resumes',
  },
  facts: {
    project: 'Project',
    ticket: 'Ticket',
    pullRequest: 'Pull request',
    added: 'Added',
  },
  // The Agents of Work (CONTEXT.md): the slots of the member's Runner.
  agents: {
    title: 'Agents',
    numbered: '{{name}} {{slot}}',
    running: '{{subject}} · {{elapsed}}',
    queued: '{{subject}} · queued',
    waitsForYou: 'Waits for you',
    free: 'Free',
  },
  // The member's Builder tickets.
  tickets: {
    title: 'Your tickets',
    // The Builder's active tickets, everyone's.
    all: 'All {{count}} in the Builder',
    empty: 'No ticket in progress: start one from the Builder.',
    startWorkflow: 'Start Workflow',
    // The row's menu: rare actions on the resolvers' ticket, out of the line.
    menu: {
      label: 'More actions for {{key}}',
      // For when the agents got it wrong: the human corrects a status, nothing else.
      changeStatus: 'Change the status',
      stopTracking: 'Stop tracking…',
    },
    remove: {
      title: 'Stop tracking {{key}}?',
      // What is lost, and what is not: removing a ticket only forgets it here.
      description: 'Its sessions stay in the history. Nothing changes on its tracker.',
      confirm: 'Stop tracking',
    },
  },
  // CONTEXT.md, Ticket status. "pushed" waits for the human to open the PR, and says so.
  ticketStatus: {
    in_progress: 'In progress',
    pushed: 'Pushed · open the PR',
    pr_open: 'PR open',
    needs_human: 'Needs you',
    merged: 'Merged',
    declined: 'Declined',
    // Cancelled in the Builder: its sessions stopped, its branch and pull request left as they were.
    cancelled: 'Cancelled',
  },
} as const;
