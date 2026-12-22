// A plan's page: its header, its tabs, its facts and the Plan tab's form.
export const planWords = {
  plan: {
    // Beside the plan's title: what the planner cost; its repositories are the chips under it.
    meta: 'planner {{planning}}',
    // The detail pane: its title as a sheet, and the button that opens it on a narrow window.
    details: 'Details',
    // The menu of the header: Reassign and Delete.
    menu: 'More actions for this plan',
    epic: {
      new: 'new epic at publish',
      none: 'no epic',
    },
    publish: {
      action: {
        publish: 'Publish',
        // What publishing writes: "Publish 2 tickets, 1 ADR and 1 term".
        publishWhat: 'Publish {{what}}',
        // The plan is partly published: publishing again retries what failed.
        again: 'Publish again',
        // Every draft is published; only edited tickets are left.
        changes: 'Publish changes',
      },
      // The question before publishing names what the publisher writes.
      title: {
        nothing: 'Publish the plan?',
        drafts: 'Publish {{drafts}}?',
        changed: 'Publish {{changed}}?',
        both: 'Publish {{drafts}} and {{changed}}?',
      },
      drafts_one: '{{count}} draft',
      drafts_other: '{{count}} drafts',
      changedTickets_one: '{{count}} changed ticket',
      changedTickets_other: '{{count}} changed tickets',
      description: {
        complete:
          'The publisher creates the tickets on the tracker of each repository and the ADRs and terms in its documentation, and updates the changed tickets.',
        // The Documentation has no page for some drafts (none of the repositories has one, or it
        // names no ADRs' index or no domain model page): they stay drafts until it has one.
        withoutDocumentation:
          'The publisher creates the tickets on the tracker of each repository and updates the changed tickets. {{leftOut}} will not be published: the documentation has no page for them. Choose one on Settings › Projects, then publish again.',
      },
      // The kinds of draft the button names.
      kinds: {
        tickets_one: '{{count}} ticket',
        tickets_other: '{{count}} tickets',
        adrs_one: '{{count}} ADR',
        adrs_other: '{{count}} ADRs',
        terms_one: '{{count}} term',
        terms_other: '{{count}} terms',
      },
      // Under Publish: why it waits, or that nothing leaves the dashboard before it.
      note: {
        noTicket: 'A plan publishes once it has a ticket: ask the planner for one.',
        questions: 'Answer the planner’s questions to publish.',
        nothingNew: 'Everything is published: change a ticket to publish it again.',
        // A planner turn or a publisher session queued — waiting for the machine — or running.
        sessionActive: 'A session of this plan is queued or running: Publish waits for it to end.',
        publishing: 'Publishing: the publisher writes your tracker and your docs.',
        nothingLeaves: 'Nothing reaches your tracker or your docs before you publish.',
      },
      // A partly published plan: the drafts the publisher could not write, each saying why.
      failed_one: '{{count}} draft was not published: its card says why.',
      failed_other: '{{count}} drafts were not published: each card says why.',
      leftOut_one: '{{count}} ADR or domain term',
      leftOut_other: '{{count}} ADRs and domain terms',
      confirm: {
        complete: 'Publish',
        withoutDocumentation: 'Publish without them',
      },
    },
    implement: {
      action: {
        notRequested: 'Implement',
        requested: 'Start ready tickets',
      },
      hint: {
        unpublished: 'Publish the plan first',
        requested: 'Implementation is on: each ticket starts when its blockers are merged',
        notRequested: 'Start the resolvers: each ticket starts when its blockers are merged',
      },
    },
    delete: {
      item: 'Delete…',
      deleted: 'Deleted “{{title}}”',
      title: 'Delete this plan?',
      description: 'Nothing is deleted on the ticket tracker or in the documentation.',
      confirm: 'Delete',
      // The plan of a Builder ticket goes only with it: cancelling the ticket in the Builder deletes
      // it, and Plans has no Delete for it.
      inBuilder: 'Cancel {{key}} in the Builder',
    },
    // The tabs of the detail pane, each beside how many it holds.
    tabs: {
      tickets: 'Tickets',
      docs: 'Docs',
      details: 'Details',
    },
  },
  // The repositories the planner reads, a chip each under the plan's title: each added or
  // taken out at once.
  repositories: {
    title: 'The planner reads',
    // On the plan of a ticket started without a plan: no planner reads it.
    holder: 'Its repository',
    add: 'Add repository',
    search: 'Search your repositories',
    noMatch: 'No other enabled repository matches.',
    remove: 'Take {{name}} out of the plan',
    added: 'Added {{name}} to the plan',
    removed: 'Took {{name}} out of the plan',
  },
  // The Docs tab: its two kinds of draft.
  docs: {
    adrs: 'ADRs',
    terms: 'Domain terms',
  },
  // The Details tab: beside the plan's own fields.
  details: {
    turns: 'Planner turns',
    planning: 'Planning',
    implementation: 'Implementation',
  },
  // Under a repository a plan's lists cannot take as it is.
  repositoryNote: {
    // A repository of the plan that left the repositories folder: it can only be taken out.
    notPresent: 'no longer in the folder',
    // A ticket of a disabled repository could not be implemented.
    notEnabled: 'not enabled: enable it on <projects>Settings › Projects</projects>',
  },
  // The Plan tab of a plan's page.
  planForm: {
    title: 'Title',
    summary: 'Summary',
    summaryHint: 'The agreed design: it becomes the description of a new epic.',
    repositories: 'Repositories',
    save: 'Save',
    saved: 'Plan saved',
  },
  // The Plan tab of a colleague's plan: what it says, read.
  planFacts: {
    noSummary: 'No summary yet: it is written as the design is agreed.',
    noDocumentation: 'None of its repositories has a Documentation',
  },
} as const;
