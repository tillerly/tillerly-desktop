// Reassign: a plan, or a ticket's plan, given to a colleague.
export const reassignWords = {
  // Reassign (D59): the plan moves to a colleague with everything open of it. Its dialog opens from
  // the plan's header and from the Builder, for its owner, an admin of a team they are in, or
  // an organization admin.
  reassign: {
    action: 'Reassign',
    title: 'Reassign the plan',
    description: 'It moves to the member you choose, with everything open of it.',
    // What moves, said as a list after the plan's title; a kind with none is not said.
    moves: {
      builderTickets_one: '{{count}} Builder ticket',
      builderTickets_other: '{{count}} Builder tickets',
      deliveryTickets_one: "{{count}} resolvers' ticket",
      deliveryTickets_other: "{{count}} resolvers' tickets",
      humanActions_one: '{{count}} human action',
      humanActions_other: '{{count}} human actions',
      queuedSessions_one: '{{count}} queued session',
      queuedSessions_other: '{{count}} queued sessions',
    },
    nothingOpen: 'Nothing open moves with it but the plan.',
    search: 'Search a member',
    noMatch: 'No member has that name.',
    // By who asks: its owner, whose teams the work goes through; an organization admin, for
    // whom any team of its owner is; anyone else, for whom a team both its owner and they are in is.
    empty: {
      own: 'No one can take it: a member must share a team with you. Add them on Settings › Teams.',
      organization:
        "No one can take it: a member must be in a team of {{name}}'s. Add them on Settings › Teams.",
      shared:
        'No one can take it: a member must share a team with {{name}} and you. Add them on Settings › Teams.',
    },
    // A running session is never moved.
    running: 'A session of this plan is running: wait for it to end, or stop it, then reassign it.',
    // The list of members, as assistive technology names it.
    members: 'Members to reassign it to',
    // Said of the member chosen, for assistive technology: the check mark is not read.
    chosen: 'chosen',
    // While who can take it is read.
    loading: 'Reading who can take it',
    // A member's teams in common, then what to know of them: the repositories they lack, which keep
    // them from taking it (the work moves onto their project of each repository); their Runner
    // offline, which does not (said, never refused; the work waits for it).
    line: {
      none: '{{teams}}',
      missing: '{{teams}} · No project of {{repositories}}',
      offline: '{{teams}} · Machine offline',
    },
    // The control plane cannot know what a machine holds.
    unpushed: "Changes not pushed from {{name}}'s machine stay there.",
    confirm: 'Reassign',
    confirmTo: 'Reassign to {{name}}',
    done: 'Reassigned to {{name}}',
  },
} as const;
