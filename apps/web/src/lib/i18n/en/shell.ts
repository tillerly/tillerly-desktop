// The frame around every page: the sidebar, its head and its menu, Go to…, the Runner's line, the
// theme, the page that is not there.
export const shell = {
  // The head of the sidebar opens the person's menu: its name says whose (D138).
  account: {
    open: 'Open the menu of {{name}}',
  },
  // Work in: the person's tenants at the top of their menu, the one worked in checked; their
  // own named Personal, an organization by its name — the word "tenant" is never on screen.
  workIn: {
    label: 'Work in',
    personal: 'Personal',
  },
  // Go to… (D138): the palette goes to a page, a section, or a form that starts something. It searches
  // nothing — no ticket, no plan —, and its name says so.
  palette: {
    open: 'Go to…',
    shortcut: '⌘K',
    title: 'Go to',
    description: 'Start a plan, or go to a page or a section of Settings.',
    placeholder: 'Go to…',
    empty: 'Nothing matches.',
    // What starts something, each the form of its screen.
    start: 'Start',
    newPlan: 'New plan',
    pages: 'Pages',
    settings: 'Settings',
  },
  // The member's machine, under the navigation, in a browser: the connection's words of CONTEXT.md
  // (Machine), whether the API hears it. In Tillerly Desktop the line says what This machine's head
  // says (runner:head).
  runner: {
    online: 'Machine online',
    connecting: 'Machine connecting',
    offline: 'Machine offline',
    // The person paused their sessions (D204): before where the Runner is, their own choice.
    paused: 'Paused',
    none: 'No machine yet',
    // Its state could not be read: said without the glyph of a problem.
    unknown: 'Machine unknown',
    sessions_one: '{{count}} session',
    sessions_other: '{{count}} sessions',
  },
  // The sidebar collapsed to its icons (D218): the page open's icon opens its list in a menu.
  listMenu: {
    open: '{{page}} list',
  },
  nav: {
    work: 'Work',
    triage: 'Triage',
    builder: 'Builder',
    plans: 'Plans',
    outcomes: 'Outcomes',
    policies: 'Policies',
    prompts: 'Prompts',
    settings: 'Settings',
  },
  // The sections of Settings: what is set once.
  settings: {
    label: 'Settings',
    // The member's own settings, before the organization's, named after it.
    you: 'You',
    // What a screen reader says for the glyph of a section that holds an alert.
    marked: 'Something to fix here',
    projects: 'Projects',
    connectors: 'Connectors',
    runner: 'This machine',
    worktrees: 'Worktrees',
    harness: 'Harness',
    teams: 'Teams',
    organization: 'Organization settings',
    // The same section in a person's own tenant, which no organization's admin sets.
    personal: 'Personal settings',
  },
  // What the agents need before they can work, above every section of Settings until all is done:
  // a row each, like the alerts', what is to do with the section of Settings that does it.
  firstStart: {
    title: 'Before the agents can work',
    progress: '{{done}} of {{total}} done',
    open: 'Open {{section}}',
    runner: {
      done: 'Your machine is set up',
      todo: 'Set up your machine',
    },
    harness: {
      done: 'The harness is ready, with its model',
      todo: 'Choose the harness and its model',
    },
    folder: {
      // Said of a folder set and of the code host alike (D83).
      done: 'Where your repositories come from is set',
      todo: 'Set the folder of your repositories',
    },
    project: {
      done: 'A project is enabled, with its tickets',
      todo: 'Enable a project and choose where its tickets are',
    },
  },
  theme: {
    label: 'Theme',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
  // An address no page answers, or a page's parameters that name nothing: said with the
  // address, and one way back, to the home of whoever asks (D51).
  notFound: {
    title: 'Page not found',
    empty: 'There is nothing at this address.',
    // A member of a team works from Work; one of no team from the teams (D51).
    toWork: 'Go to Work',
    toTeams: 'Go to Teams',
    // A page outside the frame: whoever opens the dashboard lands on their home.
    toDashboard: 'Open the dashboard',
  },
} as const;
