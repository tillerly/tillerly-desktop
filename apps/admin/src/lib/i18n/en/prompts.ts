// The words of a prompt block's text in the control panel: the four actors, what each
// placeholder is filled with and the line of one none of a block's actors fills. A copy of the
// dashboard's Prompts words, in the form the block's editor needs (D178).
export const prompts = {
  // All four actors, in the API's order.
  actors: {
    triage: 'Triage',
    resolver: 'Resolver',
    planner: 'Planner',
    publisher: 'Publisher',
  },
  // An unknown placeholder, said where it is.
  unknown: 'Not filled for the {{actor}}',
  // What each placeholder is filled with (07-PROMPTS.md: the meanings are the applications'
  // words, not the API's).
  // A plan's repositoryPath1, repositoryPath2… share one; a name with none shows alone.
  placeholders: {
    ticketProjectKey: 'the key of the project’s ticket tracker project',
    ticketLabel: 'the label the project’s tickets carry',
    baseBranch: 'the base branch of the session’s project',
    newTicketFields: 'the fields a new ticket is given',
    ticketTitleFormat: 'how a new ticket’s title is written',
    repoName: 'the repository’s name, in every session',
    codeHostRepo: 'the repository’s path on its code host',
    codeHostName: 'the code host’s name',
    pullRequestCreateUrl: 'the address that opens a pull request',
    resolverNumber: 'this resolver’s number',
    resolverCount: 'how many resolvers run at once',
    triageWindow: 'how far back the triage reads',
    ticketSelection: 'which ticket the session works on',
    ticketKeyExample: 'an example of a ticket’s key',
    ciConfigFiles: 'the repository’s CI configuration files',
    documentationPages: 'the documentation pages of the repository',
    ticketsGuide: 'how to use the ticket tracker connected',
    documentationGuide: 'how to use the documentation connected',
    logsGuide: 'how to use the logs connected',
    harnessRulesFiles: 'the rules files the harness reads',
    repoPath: 'the repository’s folder on the machine the session runs on',
    worktreesDir: 'the folder of the session’s worktrees',
    planTitle: 'the plan’s title',
    repositories: 'the plan’s repositories',
    ticketSummaryFormat: 'how a ticket’s summary is written',
    epic: 'the plan’s epic',
    repositoryPath: 'the folder of one of the plan’s repositories',
  },
} as const;
