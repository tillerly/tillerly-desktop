// The drafts of a plan: the ticket drafts, the ADR drafts and the domain terms, and their forms.
export const draftsWords = {
  drafts: {
    // What the publisher recorded when a draft failed.
    notPublished: 'Not published: {{error}}',
    edit: 'Edit',
    delete: 'Delete',
    confirmDelete: 'Delete',
    save: 'Save',
  },
  // The type of a ticket draft, as Jira names its issue types in lowercase.
  ticketType: {
    story: 'story',
    task: 'task',
    bug: 'bug',
  },
  // Jira's priorities, by their Jira names.
  priority: {
    Highest: 'Highest',
    High: 'High',
    Medium: 'Medium',
    Low: 'Low',
    Lowest: 'Lowest',
  },
  tickets: {
    empty: 'No ticket yet: the planner drafts them as the design takes shape.',
    add: 'Add a ticket',
    // The position of a ticket draft: the order of work (CONTEXT.md, T<N>).
    position: 'T{{position}}',
    changed: 'Changed · publish again',
    points_one: '{{count}} pt',
    points_other: '{{count}} pts',
    facts: '{{repository}} · {{points}} · {{priority}}',
    factsBlocked: '{{repository}} · {{points}} · {{priority}} · blocked by {{blockers}}',
    deleteTitle: 'Delete T{{position}}?',
    deleteDescription: 'The tickets after it move one position earlier.',
    implementationSession: 'implementation session',
    pullRequest: 'PR #{{id}}',
    start: {
      now: 'Start now',
      // The last session ended without claiming it, or its Builder ticket was cancelled (D80).
      again: 'Start again',
      queued: '{{key}} queued on a resolver',
    },
    description: 'Description',
  },
  ticketForm: {
    published:
      '{{key}} is on the tracker: saving marks it changed, and publishing the plan again updates it. It keeps its repository and its type.',
    // A resolver read the description when its session started: an edit does not reach it.
    publishedStarted:
      '{{key}} is on the tracker: saving marks it changed, and publishing the plan again updates it. It keeps its repository and its type. A resolver already started it: it read the description when it started.',
    repository: 'Repository',
    type: 'Type',
    impactedService: 'Impacted service',
    storyPoints: 'Story points',
    priority: 'Priority',
    order: 'Order (T)',
    // An empty order puts the ticket last.
    orderPlaceholder: 'last',
    title: 'Title',
    // The ship-design convention for the title of a ticket.
    titleHint: 'Imperative, lowercase, about 50 characters',
    blockedBy: 'Blocked by',
    description: 'Description',
    descriptionHint: 'Markdown: Context, Changes, Validation, Constraints / Notes, Tests',
    // The sections of a ticket description a new draft starts with.
    descriptionTemplate: '## Context\n\n## Changes\n\n## Validation\n\n## Tests\n',
  },
  adrs: {
    // When an ADR is worth writing, after grill-with-docs.
    guidance:
      'Only for decisions that are hard to reverse, surprising without context, and the result of a real trade-off.',
    // A published ADR links to its page in the documentation.
    page: 'Open its page',
    read: 'Read',
    deleteTitle: 'Delete this ADR draft?',
    add: 'Add an ADR',
  },
  adrForm: {
    title: 'Title',
    tags: 'Tags',
    tagsHint: '{{min}} to {{max}}, lowercase and hyphen-separated, comma between them',
    // An example of tags.
    tagsPlaceholder: 'refund, data-model',
    body: 'Body',
    bodyHint:
      'Context, Decisions (Decision, Alternatives rejected, Rationale), Consequences. The number, date, status, tickets and epic are added when published.',
    // The sections of an ADR a new draft starts with.
    template:
      '## Context\n\n## Decisions\n\n### 1. \n\n**Decision:** \n\n**Alternatives rejected:**\n\n- \n\n**Rationale:** \n\n## Consequences\n\n- **Positive:** \n- **Negative:** \n',
  },
  terms: {
    // The ubiquitous language: CONTEXT.md.
    guidance:
      'Terms of the ubiquitous language, added to the domain model page when the plan is published.',
    onDomainPage: 'On the domain page',
    deleteTitle: 'Delete the term “{{term}}”?',
    term: 'Term',
    definition: 'Definition',
    add: 'Add term',
  },
} as const;
