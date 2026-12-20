// The plans list and what a plan's row and badges say: whose plan it is, its status, the planner's
// turn, the implementation, the epic and where it publishes.
export const listWords = {
  // A colleague's plan: whose it is, at the top of its page (its row in the list names
  // its owner, as data). Only its owner changes it.
  owner: {
    notice: {
      title: "{{name}}'s plan",
      description: 'You can read it and its conversation; only they change it.',
    },
  },
  // Between two facts of one thing: the repositories, the epic and the costs of a plan.
  separator: ' · ',
  // Between the items of a list written in a sentence: repositories, Jira keys, T<N>.
  listSeparator: ', ',
  // A draft not published yet: a ticket, an ADR or a term, and a planned ticket with no Jira key.
  draft: 'Draft',
  // The plans in the sidebar, grouped by whose turn it is, each row with one line of state.
  list: {
    title: 'Plans',
    empty: 'No plan yet.',
    newPlan: 'New plan',
    groups: {
      needsYou: 'Needs you',
      planning: 'Planning',
      implementing: 'Implementing',
      done: 'Done',
    },
    line: {
      plannerAnswering: 'Planner is drafting',
      // A planner turn that cannot start: its page says why.
      plannerWaiting: 'Planner is waiting',
      publishing: 'Publishing',
      questions_one: '{{count}} question',
      questions_other: '{{count}} questions',
      // Some drafts failed: publishing again retries only those.
      partlyPublished: 'Partly published · {{published}} of {{count}}',
      readyToPublish_one: 'Ready to publish · {{count}} ticket',
      readyToPublish_other: 'Ready to publish · {{count}} tickets',
      // The planner answered with no question and no ticket yet: the member writes next.
      yourTurn: 'Your turn to write',
      readyToImplement_one: 'Ready to implement · {{count}} ticket',
      readyToImplement_other: 'Ready to implement · {{count}} tickets',
      merged: '{{merged}} of {{count}} merged',
    },
  },
  newPlan: {
    title: 'New plan',
    description:
      'Describe what you want to build: the planner reads the repositories you pick, the ADRs and the domain model, and grills you until the design is clear.',
    titleLabel: 'Title',
    // An example of a plan title, not a label.
    titlePlaceholder: 'Show the refund status at checkout',
    repositories: 'Repositories involved',
    repositoriesPicked: 'Repositories involved ({{count}})',
    search: 'Search',
    noMatch: 'No repository matches.',
    // No repository listed at all: the search finds nothing whatever is typed, so it says where they
    // come from.
    noRepository:
      'No repository yet: import yours or set their folder on <projects>Settings › Projects</projects>.',
    brief: 'What do you want to build?',
    // The brief: CONTEXT.md, Planning. The planner writes the drafts in English whatever the brief's language.
    briefDescription:
      'Your first message to the planner. Write it in any language: the drafts will be in English.',
    start: 'Start planning',
    starting: 'Starting…',
    // Leaving the form with something typed or chosen, before the plan starts.
    leave: {
      title: 'Discard this new plan?',
      description: 'What you wrote and chose is not saved: no plan starts.',
      confirm: 'Discard',
      keep: 'Keep editing',
    },
  },
  // A plan's epic (CONTEXT.md, Epic), optional: none, a new one, or an open epic of the trackers of
  // its repositories. The words name no tracker.
  epic: {
    label: 'Epic',
    none: 'No epic',
    new: 'New epic',
    hint: {
      none: 'The tickets are published without an epic.',
      new: 'Created with the plan title when you publish.',
      existing: 'The tickets are linked to it when you publish.',
    },
    locked: {
      published: 'The tickets are published: the epic cannot change.',
    },
    search: 'Search the open epics',
    open: 'Open epics',
    pickRepository: 'Pick a repository to see its open epics.',
    loading: 'Reading the open epics…',
    noMatch: 'No open epic matches.',
    // A site that cannot be read offers none of its epics.
    unreadable: 'The epics on {{site}} could not be read.',
  },
  // Where a plan publishes its ADRs and terms, asked only when its repositories'
  // Documentation differs.
  publishIn: {
    label: 'Publish ADRs and terms in',
    hint: 'Its documentation: the ADRs’ index and the domain model the publisher writes.',
    // None chosen: the API takes the first repository of the plan with a Documentation.
    none: 'Choose a repository',
  },
  // Where a planned ticket is (CONTEXT.md, Implementation state), before a resolver claims it;
  // then it is the ticket's status, in Delivery's words.
  implementation: {
    draft: 'Draft',
    // Published, implementation not asked for yet.
    not_requested: 'Published',
    waiting: 'Waiting for {{keys}}',
    ready: 'Ready',
    queued: 'Queued',
    running: 'Implementing',
    // A session ended without claiming it.
    failed: 'Not started',
  },
} as const;
