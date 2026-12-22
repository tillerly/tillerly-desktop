import type { TicketsKey } from '@/lib/tickets-key';

// Where a ticket goes into the flow: the page's title, its button and the list's foot.
const START_WORKFLOW = 'Start Workflow';

// The Builder page: a ticket of the member's projects through the fixed flow of Steps, from plan to merge
// (CONTEXT.md, Builder). The words of a Step are the flow's, as the glossary names them.
export const builder = {
  // Between a name and what is said of it.
  separator: ' · ',
  title: 'Builder',
  // The Builder with no active ticket: the main pane says how one gets there.
  empty: {
    title: 'No ticket in the Builder yet.',
    description:
      'Start Workflow on a ticket of your projects, and it goes from plan to merge here.',
  },
  steps: {
    plan: 'Plan & revision',
    publish: 'Publish',
    resolve: 'Resolve',
    pull_request: 'Pull request',
    ci: 'CI',
    qa: 'QA',
    merge: 'Merged',
  },
  stepState: {
    pending: 'Not reached',
    // Its session waits to start: for a free slot, or for what its blocked reason names (D219).
    queued: 'Queued',
    running: 'In progress',
    waiting: 'Waiting',
    needs_you: 'Needs you',
    done: 'Done',
    skipped: 'Skipped',
    failed: 'Failed',
    closed: 'Closed',
  },
  // A queued Step whose session cannot start yet, with its blocked reason: what to fix (D219).
  queuedFor: 'Queued — {{reason}}',
  // A Builder ticket's status, the glossary's words (CONTEXT.md, Builder ticket): Active is not a
  // tracker's In progress, which the table of the tickets of the projects shows too.
  status: {
    active: 'Active',
    done: 'Done',
    declined: 'Declined',
  },
  // What Start Workflow says of the tickets it could not read, or read none of.
  panel: {
    // Said only once every source was read and listed none: with a failure, the failure alone.
    empty: 'No ticket of your projects can start: every one is done, planned or in the Builder.',
    // No enabled project says where its tickets are: nothing is read, and no tracker is known.
    noSource:
      'No enabled project says where its tickets are. Configure one on Settings › Projects: its Tickets connector, and the project or repository its tickets are in.',
    // What a project's Tickets read their tickets in, as its connector's plug-in names it
    // (ConnectorGuidance.ticketsKey), the words of Settings › Projects in a sentence; a connector a
    // human added says a project key.
    ticketsKey: {
      projectKey: 'project key',
      repository: 'Issues repository',
      projectPath: 'Issues project',
    } satisfies Record<TicketsKey, string>,
    // Some enabled projects list no ticket: no Tickets connector, a connector with no site URL,
    // Tickets that name no project of their tracker (and none read for its repository) or one of
    // another shape (a project key where a repository is read), a project its tracker could not read
    // while the others of the site were — a repository the token does not see —, or a filter that
    // read none of the tickets of a site read whole — a mistyped label most often; their tickets can
    // still start there (D132).
    unconfigured: {
      noTickets_one: 'Not read: {{names}}. It has no Tickets connector.',
      noTickets_other: 'Not read: {{names}}. They have no Tickets connector.',
      noSite_one: 'Not read: {{names}}. Its Tickets connector has no site URL.',
      noSite_other: 'Not read: {{names}}. Their Tickets connector has no site URL.',
      noTicketsKey_one: 'Not read: {{names}}. Its Tickets name no project.',
      noTicketsKey_other: 'Not read: {{names}}. Their Tickets name no project.',
      badTicketsKey_one:
        'Not read: {{names}}. Its Tickets name a project in a form its tracker does not read: correct it in Configure.',
      badTicketsKey_other:
        'Not read: {{names}}. Their Tickets name a project in a form their tracker does not read: correct it in Configure.',
      notRead_one:
        'Not read: {{names}}. Its tracker could not read its project: check it exists and its credential can read it.',
      notRead_other:
        'Not read: {{names}}. Their tracker could not read their projects: check they exist and the credential can read them.',
      readsNoTicket_one:
        'No ticket read for {{names}}: its Tickets filter matches none. Check its {{field}} and its label.',
      readsNoTicket_other:
        'No ticket read for {{names}}: their Tickets filters match none. Check the {{field}} and the label of each.',
    },
    toProjects: 'Open Settings › Projects',
    toConnectors: 'Open Settings › Connectors',
    // A site of a tracker did not answer: its tickets are missing, the others are listed.
    failed: 'The tickets on {{site}} could not be read',
    // The filters hide every ticket listed.
    noMatch: 'No ticket matches these filters.',
    clear: 'Clear filters',
  },
  // Start Workflow (/builder/start): the tickets of the member's projects in the main
  // pane, the filters in the sidebar, the ticket chosen and its Start in the detail pane. Its form is
  // also the popover of a bug's item on Work.
  start: {
    page: {
      title: START_WORKFLOW,
      // The breadcrumb's first part, a link to the Builder.
      builder: 'Builder',
    },
    // How many tickets the filters let through, of all those listed.
    showing: 'Showing {{shown}} of {{count}}',
    search: 'Search the tickets of your projects by key or summary',
    list: 'Tickets of your projects',
    // Under the list: where the tickets come from, and what is never listed (04-SCREENS.md).
    footnote:
      "Read from your trackers with each project's ticket filter. Epics and tickets already in the Builder are not listed.",
    // The filters, in the sidebar while Start Workflow is open.
    filters: {
      label: 'Filters',
      codeHost: 'Code host',
      repository: 'Repository',
      sprint: 'Sprint',
      all: 'All',
      // In no active or future sprint, as on the board (CONTEXT.md, Sprint of a ticket).
      backlog: 'Backlog',
      // A repository's checkbox, read out with how many tickets it reads.
      repositoryCount_one: '{{name}}, {{count}} ticket',
      repositoryCount_other: '{{name}}, {{count}} tickets',
      // Beside Repository: how many are unchecked, seen with the section closed.
      hidden_one: '{{count}} hidden',
      hidden_other: '{{count}} hidden',
    },
    detail: {
      label: 'Ticket',
      // The button that opens it as a sheet on a narrow window.
      open: 'Details',
      none: 'Choose a ticket to start it.',
      // The ticket of the URL is not listed: started meanwhile, or no longer read.
      notListed: '{{key}} is not in the list: it may be in the Builder now, or no longer read.',
    },
    // The popover of a bug's item on Work.
    open: 'Start…',
    title: 'Start {{key}}',
    // The project it starts in, among those whose filters read it first (D132).
    repository: 'Starts in',
    // The ticket branch it starts on (D136): a new one, or an existing branch of the repository whose
    // work and open pull request the resolver continues.
    branch: {
      label: 'Branch',
      new: 'New branch {{name}}',
      newUnnamed: 'New branch',
      chosen: '{{name}}',
      hint: 'On an existing branch, the resolver continues the work already there, and its open pull request.',
    },
    mode: 'How it starts',
    submit: START_WORKFLOW,
    // The toast's action: the Builder ticket's page.
    openTicket: 'Open',
    withPlan: {
      label: 'With a plan',
      description: 'The planner reviews it with you first, in its plan.',
      // "Next", never "now": the session may wait for a Runner or a free slot.
      started: '{{key}} is in the Builder: the planner reads it next',
    },
    // No review with the planner: a resolver starts at once.
    withoutPlan: {
      label: 'Without a plan',
      description: 'A resolver starts on it at once.',
      started: '{{key}} is in the Builder: a resolver starts on it next',
    },
    // What happens once it starts, by the way it starts; the slot's line last.
    next: {
      title: 'What happens next',
      withPlan: {
        plan: 'A plan is created with this ticket as T1.',
        planner: "The planner reads the code and asks only what it can't decide.",
      },
      // Without a plan there is still one, Tillerly's, holding the ticket as its tracker has it.
      withoutPlan: {
        ticket: 'Tillerly opens a plan to hold it, with nothing for you to review.',
        branch:
          'A resolver works on it on its ticket branch, then asks you to open its pull request.',
      },
      slot: 'A resolver takes it when a slot is free.',
      // With the figures, D58's rule: who never chose their slots has as many as the limit allows,
      // so raising the limit raises theirs.
      slotNow:
        'A resolver takes it when a slot is free. Now: {{free}} of {{count}} free. Until you choose your number on Settings › Harness, you have as many as the limit allows.',
    },
    // Why a ticket listed cannot start: a few words on its row, a sentence in its detail.
    blocked: {
      label: {
        ofPlan: 'Of a plan',
        tracked: 'A resolver has it',
        // Its status category on the tracker is in progress: somebody works on it already.
        inProgress: 'In progress on the tracker',
        done: 'Done',
        epic: 'Epic',
        // No enabled project has its Tickets on the ticket's site and tracker project (D132).
        needsRule: 'No project can take it',
      },
      ofPlan: 'It is a ticket of the plan “{{plan}}”: it starts when the plan is implemented.',
      tracked: 'A resolver of {{project}} has it already.',
      inProgress: 'Somebody works on it already: it is in progress on its tracker.',
      done: 'It is done on its tracker.',
      epic: 'An epic is not started: its tickets are.',
      needsRule: "No enabled project has its Tickets on this ticket's project of its tracker.",
      openPlan: 'Open the plan',
      inBuilder: 'It is in the Builder.',
      openInBuilder: 'Open it in the Builder',
    },
  },
  // A ticket of a plan of Plans, put in the Builder by its implementation (D80): its T<N> and its plan.
  planned: {
    // <plan/> is the plan's title, as the link to it.
    page: 'T{{position}} of <plan/>',
  },
  // A colleague's Builder ticket: whose it is, on its page (its row names its owner, as
  // data). Only its owner acts on its Steps; who may reassign it moves it with its plan (D59).
  owner: {
    page: "{{name}}'s Builder ticket: only they act on its Steps.",
  },
  list: {
    title: 'Builder tickets',
    // What each status holds, and how it fills.
    empty: {
      active: 'Nothing in the Builder yet.',
      done: 'No ticket has been merged from the Builder yet.',
      declined: 'No declined ticket.',
    },
    // The menu of the statuses the list shows, read out with the one shown.
    show: 'Show: {{status}}',
    groups: {
      // The words of CONTEXT.md, Builder.
      needsYou: 'Needs you',
      working: 'Working',
      waitingOnOthers: 'Waiting on others',
    },
    // A group shows its first rows; the others are a click away.
    more_one: '{{count}} more',
    more_other: '{{count}} more',
    // At the foot of the list: the page of the tickets of the projects.
    startWorkflow: START_WORKFLOW,
    // Said once, when a poll brings tickets that need the member.
    announce: {
      one: '{{key}} needs you: {{step}}',
      many_one: '{{count}} Builder ticket needs you',
      many_other: '{{count}} Builder tickets need you',
    },
  },
  ticket: {
    // Under 1,100 px the detail pane is a sheet, opened from the header.
    details: 'Details',
    detailsTitle: 'Details of {{key}}',
  },
  // The rail of the seven Steps under the header (D141): a Step chosen shows its attempt below.
  rail: {
    label: 'The Steps of {{key}}',
    step: '{{step}}: {{state}}',
    flow: 'Show the flow',
    // A ticket's row on Work: the Step that waits for the member, else the one it is at, in
    // its state.
    progress: '{{step}} · {{state}}',
  },
  canvas: {
    label: 'The flow of {{key}}',
    description:
      'Each Step with its state, and the loop back to the resolver. Choose a Step to read its attempt.',
  },
  // The stream of the Step chosen: its session's log, condensed.
  stream: {
    label: 'What {{step}} did',
    empty: 'No line yet.',
    // Its log deleted by the retention (D119): the organization's, or in a person's own tenant theirs
    // (D174).
    gone: {
      organization: "Its log was deleted by your organization's log retention.",
      personal: 'Its log was deleted by your log retention.',
    },
    none: 'Nothing has happened in the Builder yet.',
    run: 'Open the session',
  },
  // A Step no session worked on: its facts, and what happened to the ticket.
  facts: {
    state: 'State',
    attempt: 'Attempt',
    // A box of the canvas: the attempt under the Step's name.
    attemptOf_one: 'Attempt {{count}}',
    attemptOf_other: 'Attempt {{count}}',
    started: 'Started',
    finished: 'Finished',
    commit: 'Commit',
    timeline: 'What happened',
    noTimeline: 'Nothing has happened yet.',
  },
  // The black card at the foot of the page: the Step that waits for the member, and what for.
  ask: {
    title: {
      needs_you: '{{step}} is waiting for you',
      failed: '{{step}} failed',
    },
    plan: {
      needs_you:
        'The planner wrote the plan: revise it with the planner on its page, then Implement.',
      failed: "The planner's session failed: read it, then start the plan again on its page.",
    },
    publish: {
      needs_you: 'The plan waits to be published, on its page.',
      failed: 'Publishing the plan failed: its page says what was refused, and publishes it again.',
    },
    resolve: {
      needs_you: 'The resolver asked for you: its question is on Work.',
      failed:
        "The resolver stopped before its work was pushed: resume it, or start again on the plan's page.",
    },
    pull_request: {
      needs_you: 'The pull request waits for you: Work says what it needs.',
      failed: 'The pull request failed: what happened says why.',
    },
    ci: {
      needs_you: 'The build waits for you on its CI.',
      failed:
        'The build of the last commit failed: Fix the build starts a resolver on its failures.',
    },
    qa: {
      needs_you: 'The build is green: test the change, then QA done.',
      failed: 'QA failed on the last commit.',
    },
    merge: {
      needs_you: 'The merge waits for you on the code host.',
      failed: 'The merge failed: what happened says why.',
    },
  },
  // The detail pane of a Builder ticket.
  detail: {
    label: 'Details',
    tabs: {
      checks: 'Checks',
      run: 'Run',
    },
    // The checks of its head commit: its build and QA (the word of the Runner's list too).
    checks: {
      ci: 'CI',
      qa: 'QA',
      noCommit: 'No commit yet',
    },
    // The session of the Step chosen on the rail.
    run: {
      agent: 'Agent',
      status: 'Status',
      model: 'Model',
      started: 'Started',
      cost: 'Cost',
      sandbox: 'Sandbox',
      none: 'No session worked on {{step}}.',
    },
  },
  // The facts of the outbox, as a line of the timeline. Each names what happened, not who did it.
  timeline: {
    RunQueued: 'Session queued',
    RunStarted: 'Session started',
    RunFinished: 'Session ended',
    ImplementationRequested: 'Implementation requested',
    PlanPublished: 'Published',
    PlanPublishFailed: 'Publishing failed',
    // Followed by the member it went to: the timeline's state of the line.
    OwnerChanged: 'Reassigned to',
    TicketStatusChanged: 'Ticket status',
    HeadCommitChanged: 'New commit pushed',
    BuildChanged: 'Build',
  },
  actions: {
    openPlan: 'Open the plan',
    openWork: 'Open Work',
    // Fix the build is Resume on a red build: the resolver reads the failed builds and pushes a fix.
    resume: 'Resume',
    fixBuild: 'Fix the build',
    // Read the comments is Resume on an open pull request whose build is not red: a review session
    // reads its comments, the member's own included, which start nothing by themselves.
    readComments: 'Read the comments',
    resumed: 'A resolver session on {{key}} is queued',
    qaDone: 'QA done',
    qaDoneToast: 'QA of {{key}} is done for this commit',
    // Cancel: until the merge, at any Step. It says what stops and what is left, since the branch
    // and the pull request are the member's to close.
    // The two answers of its dialog: "Cancel" alone would read as either.
    cancelConfirm: 'Cancel ticket',
    keep: 'Keep it',
    cancelTitle: 'Cancel {{key}}?',
    cancelDescription:
      'Its sessions stop, its plan is deleted, and its resolver lets it go. Its branch, its pull request and its status on the tracker stay as they are. The ticket can then start again.',
    // A ticket of a plan of Plans (D80): the plan keeps it, and does not start it again by itself.
    cancelDescriptionPlanned:
      'Its sessions stop and its resolver lets it go. Its plan keeps it and does not start it again: Start again on the plan puts it back. Its branch, its pull request and its status on the tracker stay as they are.',
    cancelled: '{{key}} was cancelled',
    // The header's menu. A started ticket moves with its own plan; a ticket of a plan of Plans moves
    // only with the whole plan.
    menu: 'More actions on {{key}}',
    cancelItem: 'Cancel the ticket…',
    reassign: 'Reassign…',
    reassignPlan: 'Reassign its plan…',
  },
} as const;
