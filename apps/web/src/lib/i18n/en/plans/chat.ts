// The conversation with the planner: the messages, the composer and the open questions.
export const chatWords = {
  chat: {
    speaker: {
      user: 'You',
      // On a colleague's plan: its human messages are its owner's.
      owner: '{{name}}',
      agent: 'Planner',
      // The messages the dashboard writes: the publisher's outcome, a turn that did not answer.
      system: 'Dashboard',
      // The brief of the plan Tillerly opens to hold a Builder ticket's ticket: the service wrote it.
      tillerly: 'Tillerly',
    },
    header: '{{speaker}} · {{at}}',
    // The first message of the conversation, the brief.
    headerBrief: '{{speaker}} · brief',
    // In place of the composer, on the plan of a ticket started without a plan in the Builder.
    holder:
      'This plan only holds a ticket started without a plan: there is no planner to write to.',
    // The composer's text area: what it is for, read by a screen reader.
    label: 'Your message to the planner',
    // Beside Send while questions are open.
    preselected: 'Recommended answers are preselected.',
    // The session that wrote an answer or a message of the dashboard.
    headerWithSession: '{{speaker}} · {{at}} · <session>session</session>',
    answering: {
      // The planner turn cannot start: its blocked reason says what to fix.
      waiting: 'Waiting: {{reason}}',
      running: 'Planner is thinking',
      queued: 'Planner is about to start',
      since: '· {{when}}',
      // The link to the turn's session: a session, as every page names it.
      liveLog: 'Open the session',
    },
    placeholder: {
      idle: 'Answer the planner, or ask for changes',
      answering: 'Write your next message: it is sent to the planner when it finishes answering',
    },
    // ⌘ Enter sends, as Ctrl Enter does.
    shortcut: '<keys><command>⌘</command><enter>Enter</enter></keys> to send',
    send: {
      message: 'Send',
      // The answers to the open questions go with what was written, as one message.
      answers_one: 'Send {{count}} answer',
      answers_other: 'Send {{count}} answers',
    },
  },
  // The planner's open questions (CONTEXT.md, Question), last in the conversation, above the composer.
  questions: {
    title: 'Open questions ({{count}})',
    // Shown one at a time: where the member is, and the way to the others.
    position: 'Question {{index}} of {{count}}',
    previous: 'Previous question',
    next: 'Next question',
    recommended: 'Recommended',
    another: 'Another answer',
    yourAnswer: 'Your answer',
    // While a turn runs, the planner may ask again, which withdraws these.
    locked: 'The planner is answering: these questions may change.',
    // Announced once, when a turn asked new questions.
    asked_one: 'The planner asked {{count}} question.',
    asked_other: 'The planner asked {{count}} questions.',
  },
} as const;
