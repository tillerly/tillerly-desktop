// The organization's teams (D50): Settings › Teams — the filter by team, the members' rows and
// the member chosen in the detail pane, with their roles, their teams, what they are doing and their
// Deactivate (D74). The invitations have their own bundle, and the roles' words are the members
// bundle's.
export const teams = {
  page: {
    title: 'Teams',
    // The header's line: the organization, its members still there, its teams.
    summary: '{{organization}} · {{members}} · {{teams}}',
    // While the teams are read.
    summaryOfMembers: '{{organization}} · {{members}}',
    members_one: '{{count}} member',
    members_other: '{{count}} members',
    teams_one: '{{count}} team',
    teams_other: '{{count}} teams',
  },
  actions: {
    newTeam: 'New team',
  },
  // The members shown: everyone, or one team's, with how many each holds.
  filter: {
    label: 'Show the members of',
    all: 'All {{count}}',
    team: '{{name}} {{count}}',
  },
  list: {
    label: 'Members',
    member: 'Member',
    teams: 'Teams',
    role: 'Role',
    runner: 'Machine',
    // Over a team with no one in it.
    empty: 'No one in this team yet.',
  },
  // The role a row says: the organization's admin first, then the admin of a team — the team shown, or
  // any in All —, else a member.
  roleWord: {
    organizationAdmin: 'Organization admin',
    teamAdmin: 'Team admin',
    member: 'Member',
  },
  // A member's Runner, as their row says it.
  runner: {
    online: 'Online',
    offline: 'Offline',
    notPaired: 'Not paired',
  },
  detail: {
    label: 'Member',
    open: 'Details',
  },
  // The member chosen, in the detail pane.
  member: {
    organizationRole: 'Role in the organization',
    teams: 'Teams',
    // A member of no team reaches the teams only, and runs nothing (D51).
    noTeams: 'In no team: they run nothing until they are in one.',
    teamRole: 'Role in {{team}}',
    addToTeam: 'Add to a team',
    chooseTeam: 'Choose a team',
    // Said under what they are doing: what a colleague sees of them.
    note: 'Their projects, credentials and machine are their own. You see their work, not their secrets.',
    passwordLink: 'Password link',
    deactivate: 'Deactivate',
    deactivateHint: 'Deactivating asks first, and is refused while they have work in progress.',
  },
  // What the member is doing, each a fact of the detail pane.
  facts: {
    runner: 'Machine',
    runnerOnline: '{{name}} · online',
    runnerOffline: '{{name}} · offline',
    notPaired: 'Not paired yet',
    enabledProjects: 'Enabled projects',
    activeTickets: 'Active tickets',
    cost: 'Cost, last 7 days',
    lastActive: 'Last active',
    now: 'Now',
    never: 'Never',
  },
  team: {
    rename: 'Rename',
    renameLabel: 'Rename {{name}}',
    addMember: 'Add a member',
    search: 'Search the members',
    nobodyToAdd: 'Everyone of the organization is in this team.',
    noMatch: 'No member with that name or email.',
    added: '{{name}} is in {{team}} now.',
    demoteTitle: 'Make {{name}} a member of {{team}}?',
    // Said before it happens: a team admin no longer manages its members, and only an admin gives
    // the role back (D50).
    demoteSelf:
      'You will no longer manage the members of {{team}}. An admin of the team or of the organization can make you admin again.',
    demoteOther:
      '{{name}} will no longer manage the members of {{team}}. An admin of the team or of the organization can make them admin again.',
    demoteConfirm: 'Make member',
    remove: 'Remove',
    removeLabel: 'Remove {{name}} from {{team}}',
    removeTitle: 'Remove {{name}} from {{team}}?',
    // Said before it happens: a member of no team runs nothing (D51).
    removeDescription:
      'They stop working from this team. If it is their only team, they cannot start anything until they are in another one.',
    removeConfirm: 'Remove',
    removed: '{{name}} left {{team}}.',
  },
  // A member of the organization, their role in it.
  members: {
    noTeam: 'No team',
    you: '{{name}} (you)',
    demoteTitle: 'Make {{name}} an organization member?',
    // Said before it happens: an admin no longer manages the people, and only another admin gives
    // the role back (D50).
    demoteSelf:
      'You will no longer manage the teams, the members or the roles. Only another admin of the organization can make you admin again.',
    demoteOther:
      '{{name}} will no longer manage the teams, the members or the roles. An admin of the organization can make them admin again.',
    demoteConfirm: 'Make member',
    // A member deactivated stays in the list, last, in no team (D74): only an invitation of their
    // email brings them back.
    deactivated: 'Deactivated',
  },
  // Deactivate: offered by an organization admin on another member. What keeps them is read
  // when the dialog opens; with nothing, it says what happens and how they come back.
  deactivation: {
    title: 'Deactivate {{name}}?',
    loading: 'Reading the work of {{name}}',
    blocked: '{{name}} still has work in progress. Reassign or finish it first:',
    builderTickets_one: '{{count}} Builder ticket:',
    builderTickets_other: '{{count}} Builder tickets:',
    plans_one: '{{count}} plan being implemented:',
    plans_other: '{{count}} plans being implemented:',
    sessions_one: '{{count}} session queued or running:',
    sessions_other: '{{count}} sessions queued or running:',
    // A session as its log names it, on the ticket it works on.
    sessionOn: '{{name}} · {{key}}',
    openTickets_one: '{{count}} open ticket of the resolvers',
    openTickets_other: '{{count}} open tickets of the resolvers',
    openHumanActions_one: '{{count}} open item waiting for them',
    openHumanActions_other: '{{count}} open items waiting for them',
    effects:
      '{{name}} leaves the organization and is signed out. Their triage schedules are turned off, they leave their teams, and their credentials here are deleted. Their account, their own work and their machine stay theirs. Their projects, connectors and history stay, with their name. Inviting their email again brings them back.',
    keep: 'Keep them',
    confirm: 'Deactivate {{name}}',
    close: 'Close',
    done: '{{name}} deactivated',
  },
  teamName: {
    newTitle: 'New team',
    renameTitle: 'Rename {{name}}',
    // What the name is for: the people of the organization find their team by it.
    description: 'The name the people of the organization know the team by, unique in it.',
    name: 'Name',
    create: 'Create team',
    save: 'Save',
    created: 'Team {{name}} created.',
  },
  invalid: {
    name: 'Give the team a name, at most {{max}} characters.',
  },
} as const;
