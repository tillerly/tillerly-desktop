import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { TicketsKey } from '@/lib/tickets-key';

// The words of the workspace feature, in the first language. They are the terms of CONTEXT.md:
// the repositories folder, a project (a repository of the member's folder or code host), the source
// of the projects, the import, its connectors by role, its ticket filter. The page: the projects
// in the main pane, the one chosen configured beside them.
export const workspace = {
  page: {
    title: 'Projects',
    description:
      'Choose the repositories the agents work on, and where their tickets, documentation and logs are.',
    // In the header, once the projects are read: how many the agents may work on, of how many.
    count: '{{enabled}} enabled of {{total}}',
  },
  folder: {
    label: 'Repositories folder',
    // An example of a folder, never the label.
    placeholder: '/Users/you/projects',
    // Saving the folder lists its repositories at once: one button, two writes.
    submit: 'Save and list repositories',
  },
  // Where all of the member's projects come from: never a mix.
  source: {
    label: 'Your projects come from',
    folder: 'Your folder',
    code_host: 'Your code host',
    // Under the choice, what switching from the source chosen does: never a mix, and the projects keep
    // their configuration (D66) — back to the folder, a project is not present until the folder lists
    // its clone; to the code host, the ones imported show again.
    hint: {
      folder:
        'One or the other, never a mix. Switching keeps your configuration: the projects you imported from the code host show again as you left them.',
      code_host:
        'One or the other, never a mix. Switching keeps your configuration: back to your folder, each project shows again once the folder lists its clone.',
    } satisfies Record<ProjectsSource, string>,
  },
  // Taking repositories of the code host as projects.
  import: {
    lead: 'Take them from your code host',
    // With the code host, no folder of the member's is read: the Runner keeps its own clones (D83).
    clonedByRunner:
      'Your machine clones them in a folder of its own, and fetches them before each session.',
    open: 'Import from the code host',
    title: 'Import from the code host',
    // Its switch is free: nothing holds the order, so the sentence says when it is worth turning on, in
    // the row's own words (rows.tickets.missing says where its tickets are not chosen yet).
    description:
      'The repositories your code host credential reads. An imported one starts off: turn it on once its row says where its tickets are.',
    // Shown only with a credential on more than one code host.
    codeHost: 'Code host',
    // Each code host of the choice, with how its last connection test went (CHOICE_STATE).
    choice: '{{name}} · {{state}}',
    state: {
      working: 'working',
      untested: 'not tested yet',
      failing: 'its last test failed',
    },
    // Above the list: the code host it was read on.
    listedOn: 'Repositories on {{name}}',
    search: 'Search by name',
    searchPlaceholder: 'Search by name…',
    // The branch a repository's work starts from, then when it last changed.
    updated: 'updated {{when}}',
    alreadyYours: 'Already yours',
    max: 'Import up to {{count}} at a time.',
    empty: {
      query: 'No repository of your code host matches “{{query}}”.',
      none: 'Your code host credential reads no repository.',
    },
    // Under a refusal of the code host: the credential is set on the Connectors page.
    connectors: 'Open Connectors',
    cancel: 'Cancel',
    submit: 'Import',
    submitCount: 'Import {{count}}',
    done_one: 'Imported {{count}} repository',
    done_other: 'Imported {{count}} repositories',
  },
  // What the last listing of the folder found. "no longer there" is said only when a repository left.
  scan: {
    found_one: 'Found {{count}} repository in {{root}}: {{added}} new.',
    found_other: 'Found {{count}} repositories in {{root}}: {{added}} new.',
    foundWithMissing_one:
      'Found {{count}} repository in {{root}}: {{added}} new, {{missing}} no longer there.',
    foundWithMissing_other:
      'Found {{count}} repositories in {{root}}: {{added}} new, {{missing}} no longer there.',
    // A project is a repository of the code host, one per member (D48).
    skipped_one:
      '{{count}} repository is not listed: it is on no code host, or another clone of a repository you have.',
    skipped_other:
      '{{count}} repositories are not listed: each is on no code host, or another clone of a repository you have.',
    // Your Runner lists the folder on your machine: Save and list saves it whether or
    // not it can. Shown whenever it cannot, folder saved or not, so the note never says it is.
    // <runner> links to Settings › This machine.
    runner: {
      connecting: 'Your machine is connecting: list the folder once it is online.',
      offline: 'Your machine is not connected: open Tillerly Desktop on it to list the folder.',
      // The same in Tillerly Desktop's window, which runs on that machine: opening it is already done.
      notReadyHere:
        'This machine is not ready yet: Tillerly gets it ready by itself, then lists the folder.',
      none: 'No machine yet: it lists the folder once <runner>Settings › This machine</runner> says it is ready.',
      silent: 'Your machine did not answer: try again.',
    },
  },
  projects: {
    // The list of the projects, for a screen reader.
    title: 'Repositories',
    // Under the rows: what enabling a project, and choosing its connectors, gives the agents.
    footnote:
      'The agents work only on enabled projects, and reach only the connectors each one chose.',
    empty: {
      title: 'No repositories yet',
      folder: 'Put your repositories in the folder above, or choose another one.',
      codeHost: 'Import them from your code host above.',
    },
  },
  // The connectors of a project by role (CONTEXT.md, Role).
  roles: {
    tickets: 'Tickets',
    documentation: 'Documentation',
    logs: 'Logs',
  },
  // The heads of the rows, before the roles.
  columns: {
    repository: 'Repository',
  },
  project: {
    // The switch of a project, for screen readers: enabled, the agents may work on it.
    enable: 'Enable {{name}}',
  },
  row: {
    // Under the name: its repository on its code host, owner and name, then its base branch.
    located: '{{repository}} · {{branch}}',
    // Under the name: the base branch its work starts from, and whether its member chose it (D120).
    branch: {
      chosen: '{{name}} · chosen',
      detected: '{{name}} · default',
      none: 'No base branch yet',
      // A repository gone from the folder: kept, with its runs and tickets, and it cannot be enabled.
      notPresent: 'Not in your folder',
    },
    tickets: {
      set: '{{name}} · {{projectKey}}',
      setWithLabel: '{{name}} · {{projectKey}} · {{label}}',
      // Without a label, on a project key other enabled projects read: it reads their tickets too.
      readsAll: '{{name}} · {{projectKey}} · every ticket: add a label',
      // Its Tickets name no project, and its tracker reads none for its repository: nothing is read.
      noKey: '{{name}} · no project: its tickets are not read',
      // An enabled project nobody reads tickets for.
      missing: 'Choose where its tickets are',
      none: 'Not set',
    },
    documentation: {
      none: 'Not set',
      connector: '{{name}}',
      adrs: '{{name}} · ADRs',
      domain: '{{name}} · Domain model',
      both: '{{name}} · ADRs · Domain model',
    },
    logs: {
      none: 'Not set',
      set: '{{name}}',
    },
  },
  // The detail pane: the project chosen, and its form.
  detail: {
    // The pane, for a screen reader, and the button that opens it on a narrow window.
    label: 'Project',
    open: 'Details',
    // Its head: whether the agents may work on it, then where it is.
    state: '{{enabled}} · {{place}}',
    enabled: {
      on: 'Enabled',
      off: 'Off',
    },
    place: {
      folder: 'present in your folder',
      notInFolder: 'not in your folder',
      codeHost: 'on your code host',
    },
    empty: 'No project yet.',
  },
  // Leaving the form with changes not saved: asked first.
  leave: {
    title: 'Discard your changes to {{name}}?',
    description: 'What you changed in its configuration is not saved.',
    confirm: 'Discard',
    keep: 'Keep editing',
  },
  // The form of the project chosen, in the detail pane.
  configure: {
    // Its groups: a role each, the base branch with the logs.
    groups: {
      tickets: 'Tickets',
      documentation: 'Documentation',
      logs: 'Logs and git',
    },
    // The connector of a role, in the group of its role.
    field: {
      connector: 'Connector',
      logs: 'Logs connector',
    },
    // The open pull request a branch of the list is the source of (D136), beside its name.
    branchPullRequest: 'PR #{{id}} open',
    // The base branch (D120): one of the code host's, or the default branch git or the code host
    // named, followed as it changes. Its name alone when one is chosen.
    baseBranch: {
      label: 'Base branch',
      hint: 'Where the branches of its tickets start from, and where their pull requests go.',
      chosen: '{{name}}',
      detected: 'Default branch ({{name}})',
      noneDetected: 'Default branch (none found yet)',
      search: 'Search branches…',
      searchLabel: 'Search the branches by name',
      // The first choice of the list: no branch chosen, the default one followed.
      followDefault: 'Follow the default branch',
      branches: 'Branches',
      loading: 'Reading the branches…',
      noMatch: 'No branch matches.',
      // The code host answers the most recently committed first, a page at a time: the last
      // choice of the list reads the next page.
      loadMore: 'Load more branches',
      loadingMore: 'Reading more branches…',
    },
    none: 'None',
    // What a label narrows the tickets read to: empty, every ticket of the tracker's project.
    labelHint: 'Optional: only the tickets with this label.',
    // A connector that works with a credential stored on the Connectors page, and has none yet.
    noCredential: '{{label}} (no credential)',
    noTicketConnector: 'Add a tracker site on the Connectors page first.',
    // What the tickets are read in, as the Tickets connector's plug-in names it (ticketsKey): a
    // tracker's project, a repository's issues, or a project's issues by its path with its groups.
    ticketsKey: {
      projectKey: 'Project key',
      repository: 'Issues repository',
      projectPath: 'Issues project',
    } satisfies Record<TicketsKey, string>,
    // What an empty one reads: a tracker whose projects are repositories reads the project's own
    // (owner/name); one whose projects are not reads nothing, and the Builder names the project.
    ticketsKeyHint: {
      projectKey: 'Such as PAYX. Empty: its tickets are not read.',
      repository: 'owner/name. Empty: the issues of this repository.',
      projectPath: 'group/project, its subgroups included. Empty: the issues of this project.',
    } satisfies Record<TicketsKey, string>,
    label: 'Label',
    filter: {
      withLabel: 'The Builder lists the open tickets of {{projectKey}} labelled {{label}}.',
      withoutLabel: 'The Builder lists the open tickets of {{projectKey}}.',
    },
    // Without a label, on a project key other enabled projects read: its filter reads every ticket of
    // the key, so the Builder lists them all under it and offers it first for each. Any project of the
    // key can take a ticket whatever its label (D132): the label says which are this repository's.
    readsOthers: {
      title: 'It reads the tickets of other projects',
      description:
        'Without a label it reads every ticket of {{projectKey}}, those of {{names}} too: the Builder lists them all under this repository and offers it first for each. Add the label that marks the work of this repository.',
    },
    // The two pages of the documentation, each by its URL and optional.
    pages: {
      adrLocation: {
        label: 'ADRs',
        placeholder: 'https://your-company.atlassian.net/wiki/spaces/ENG/pages/42',
        hint: 'The index of the ADRs: each ADR is a child page of it, listed in it.',
      },
      domainLocation: {
        label: 'Domain model',
        placeholder: 'https://your-company.atlassian.net/wiki/spaces/ENG/pages/43',
        hint: 'The page of the domain model (DDD): the terms of each plan are added to it.',
      },
    },
    followComments: 'Follow comments',
    followCommentsHint:
      'Within a few minutes the resolver that holds a ticket starts a session for a new comment on its pull request, or for a new comment on its tracker while its pull request is open.',
    // Back to what is saved, nothing sent.
    discard: 'Discard',
    save: 'Save',
    saved: '{{name}} saved',
  },
  // What a refused field of the project's form needs.
  invalid: {
    baseBranch: 'Choose a branch of the list.',
    // What the Tickets connector chosen reads its tickets in (ticketsKey), written as one word: its own
    // form, refused by the API, is said in the tracker's words.
    projectKey: {
      projectKey: 'Write the project’s key as one word, such as PAYX.',
      repository: 'Write the repository as owner/name, such as acme/shop.',
      projectPath: 'Write the project’s path as group/project, such as acme/shop.',
    } satisfies Record<TicketsKey, string>,
    label: 'Write a shorter label.',
    page: 'Write the full https URL of a page, e.g. https://your-company.atlassian.net/wiki/spaces/ENG/pages/42, or leave it empty.',
  },
} as const;
