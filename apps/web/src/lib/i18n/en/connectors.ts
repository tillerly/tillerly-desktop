// The words of the connectors feature, in the first language. They are the terms of CONTEXT.md:
// connector, credential, server name, authorized in the harness (Claude, for the member).
// <code> and <strong> are the markup of a sentence, rendered by RichText: a command or a path in
// a sentence stays in it, so a translator moves the sentence around it.
export const connectors = {
  page: {
    title: 'Connectors',
    // Said on the page, because the service holds the member's tokens: where they go, and where not.
    description:
      'The services the agents use. Keep them authorized in Claude, or store a credential here: it is encrypted on this machine and sent only to its service.',
    // The header's menu: each opens its dialog.
    add: 'Add a connector',
    addServer: 'Your own MCP server',
    addSite: 'A tracker site',
    // Under the rows: what a credential that stopped working does.
    footnote: 'An expired or refused credential blocks the runs that need it.',
  },
  // The groups of the rows, as the API's catalogue places each connector.
  groups: {
    tickets: 'Tickets',
    code_host: 'Code host',
    ci: 'CI',
    logs: 'Logs',
    documentation: 'Documentation',
    other: 'Other',
  },
  // What a row says of its connector, beside its glyph. {{account}} as in authMode.
  state: {
    harness: 'Authorized in {{account}}',
    problem: 'Problem',
    notConnected: 'Not connected',
    expired: 'Expired on {{day}}',
    refused: 'Refused on {{day}}',
    // The whole days before its last valid day: none on that day itself.
    expiring_zero: 'Expires today',
    expiring_one: 'Expires in {{count}} day',
    expiring_other: 'Expires in {{count}} days',
    connected: 'Connected',
    notChecked: 'Not checked',
  },
  // The detail pane: the connector chosen.
  detail: {
    // The pane, for a screen reader, and the button that opens it on a narrow window.
    label: 'Connector',
    open: 'Details',
    empty: 'No connector yet.',
    // The black card of a credential that stops the runs: when, and who waits. The API keeps no
    // trace of which runs wait: the projects that use it are said.
    blocks: {
      title: 'Blocks your runs',
      refused: '{{name}} refused this credential on {{day}}.',
      expired: 'This credential of {{name}} expired on {{day}}.',
      projects_zero: 'No project uses it yet.',
      projects_one: '{{projects}} uses it: its runs wait until a new test passes.',
      projects_other: '{{projects}} use it: their runs wait until a new test passes.',
    },
    // Under the secret: why its field is empty.
    secretHint: 'Stored encrypted. Never shown again: only its last characters.',
    // Under the secret once the address typed moves to another server: the stored token is deleted
    // with the move, never sent to the new address.
    tokenAgain:
      'The address moves to another server: the stored token is never sent there. Type it again to save.',
    // The last check's words, after when it ran: a check made before a change reads as the old one.
    testedMessage: 'Tested {{when}}: {{message}}',
    // Remove's question, the connector used: the projects whose agents stop.
    removeUsedBy_one: 'The agents that need it stop until you add a new one: {{projects}} uses it.',
    removeUsedBy_other:
      'The agents that need it stop until you add a new one: {{projects}} use it.',
    facts: {
      usedBy: 'Used by',
      usedByNone: 'No project',
      lastTest: 'Last test',
      // When it ran, and what it found (health).
      lastTestValue: '{{when}} · {{health}}',
      never: 'Never',
      account: 'Account',
      tools: 'Tools',
    },
    // The footer's one button, by what it sends.
    primary: {
      // The typed credential is tested before it is stored (D223): the button says so.
      connect: 'Test and connect',
      replace: 'Test and replace',
      save: 'Save',
    },
    test: 'Test',
    discard: 'Discard',
    saved: '{{name}} saved',
  },
  // Leaving the form with changes not saved: asked first, as on Projects.
  leave: {
    title: 'Discard your changes to {{name}}?',
    description: 'What you changed is not saved: its credential and its settings stay as they are.',
    confirm: 'Discard',
    keep: 'Keep editing',
  },
  // {{account}} is the account of the member's harness, as its plug-in names it ("Claude", D105), or
  // harnessAccount while the harness is not read yet.
  authMode: {
    harness: 'Authorized in {{account}}',
    credential: 'Credential stored here',
    harnessAccount: 'the harness',
  },
  card: {
    // A site of a tracker with no URL: its projects are not read.
    siteMissing: 'Set the site URL: the projects on this connector are not read until then.',
    serverName: 'Server name in {{account}}',
    // An example, not a label: the name `claude mcp list` gives a claude.ai connector, the only kind of
    // server outside their MCP configuration Claude Code's sessions load (D182).
    serverNamePlaceholder: 'claude.ai Datadog',
    url: {
      mcp: 'MCP server URL',
      api: 'API URL',
      // A site of a tracker, the Jira connector included: where its projects' tickets are read.
      site: 'Site URL',
      sitePlaceholder: 'https://your-company.atlassian.net',
      // A code host's API, read-only: the hosted service, the field kept for a server of one's own.
      hosted: 'Hosted on',
      hostedOnly: 'Only {{host}} for now: a self-managed {{name}} is not supported yet.',
    },
    // The label a new credential starts with.
    credentialLabel: '{{name}} token',
    delete: {
      button: 'Delete connector',
      title: 'Delete {{name}}?',
      // What is lost — its credential and its Policy rules, which go with it —, and what the member
      // still has to do by hand.
      description:
        'Its credential is deleted too, and so are the rules of your Policy that allow its tools. A project that uses it keeps it from being deleted: choose another connector in its configuration on Settings › Projects first.',
      confirm: 'Delete',
    },
  },
  // The help of the built-in connectors, under the keys their plug-ins name in the API's catalogue
  // (ConnectorView.guidance): a key the API names that is not here shows no help.
  help: {
    // How to create the credential of each built-in connector.
    credential: {
      atlassian:
        'At <strong>id.atlassian.com → Security → API tokens → Create API token with scopes</strong>, pick the Jira granular scopes the agents need (read and write work items, comments and transitions). Your organization admin must enable API token authentication for the Rovo MCP server. Atlassian tokens expire within a year: copy the expiry date here.',
      bitbucket:
        'At <strong>id.atlassian.com → Security → API tokens → Create API token with scopes → Bitbucket</strong>, pick only the read scopes for pull requests and repositories, and for workspaces when one of your repositories is public: there, only the comments of its workspace’s members start a session. The username is your Atlassian account email. Copy the expiry date of the token here.',
      // One fine-grained token, one owner, for this service and the agents — Issues read and
      // write, for the agents' MCP server; Actions read, for the workflow runs.
      github:
        'At <strong>github.com → Settings → Developer settings → Fine-grained tokens → Generate new token</strong>, choose the owner of your projects’ repositories, then <strong>Only select repositories</strong>, and grant read-only access to <strong>Contents</strong>, <strong>Metadata</strong>, <strong>Pull requests</strong> and <strong>Actions</strong>, and read and write access to <strong>Issues</strong>. A token reads one owner’s repositories: one whose organization requires approval works once an admin approves it. Copy its expiry date here.',
      // One fine-grained token for the groups or the projects of the member's projects,
      // for this service and the agents, in the steps and the words of GitLab's token page
      // (docs.gitlab.com, auth/tokens/fine_grained_access_tokens): its resources are filtered by tab,
      // each granted its own actions. Read on the code and the merge requests, and on Member, which says
      // whose notes start a session in a project anyone sees (D212); Work Item holds
      // the issues, their notes, their links and the milestones — GitLab has no Issue resource to read
      // or write —, Read for this service, Create and Update for the agents; Label for
      // search_labels; Pipeline and Job for the pipelines and a red one's logs; User and the list
      // of Project in the User tab, with Execute on MCP tool, without which GitLab's MCP server answers
      // 403. A legacy, project or group token is refused by that server whatever its scopes, and so is
      // every token while no top-level group of the member allows it: the Test asks the server (D166).
      gitlab:
        "Create one <strong>fine-grained personal access token</strong> for this service and the agents:<ol><li>At <strong>gitlab.com → your avatar → Edit profile → Access → Personal access tokens</strong>, open <strong>Generate token</strong> and choose <strong>Fine-grained token</strong>, not a legacy one.</li><li>Under <strong>Group and project access</strong>, choose the groups or the projects of your projects.</li><li>Under <strong>Add resource permissions</strong>, in the <strong>Group and project</strong> tab: <strong>Read</strong> on Project, Member, Branch, Commit, Merge Request, Pipeline, Job and Label, and <strong>Read</strong>, <strong>Create</strong> and <strong>Update</strong> on Work Item, which holds the issues, their notes and their links.</li><li>In the <strong>User</strong> tab: <strong>Read</strong> on User and on Project, which lists your projects, and <strong>Execute</strong> on MCP tool, for the agents.</li><li>Choose its expiration date, a year at most, and copy it below.</li></ol>GitLab's MCP server, which the agents use, refuses a legacy, project or group access token, and any token while your top-level group turns off <strong>Settings → General → Permissions and group features → MCP client access → Allow connection to GitLab</strong>, on by default. <strong>Test</strong> asks it.",
      buildkite:
        'In Buildkite, <strong>Personal settings → API access tokens → New API access token</strong>: choose your organization and the <code>read_builds</code> and <code>read_build_logs</code> scopes. Set the API URL below to <code>https://api.buildkite.com/v2/organizations/&lt;organization slug&gt;</code>, the slug in the address of your Buildkite dashboard. The Builder reads your builds, and a Fix the build session reads the logs of a red one.',
      datadog:
        'In Datadog, <strong>Organization settings → API keys</strong> and <strong>Application keys</strong>. Set the MCP server URL below to the MCP endpoint of your Datadog site.',
      jira: 'At <strong>id.atlassian.com → Security → API tokens → Create API token</strong>: the username is your Atlassian account email. Set the Site URL to your Jira site, e.g. <code>https://your-company.atlassian.net</code>. Copy the expiry date of the token here.',
    },
    // How to authorize each built-in MCP server inside Claude Code: as a claude.ai connector, the only
    // servers its sessions load beside their MCP configuration — never one of claude mcp add (D182).
    harness: {
      atlassian:
        'Uses the claude.ai connector: <strong>claude.ai → Settings → Connectors → Atlassian</strong>. The server name is the one <code>claude mcp list</code> shows for it, starting with <code>claude.ai</code>. A server added with <code>claude mcp add</code> is not loaded by the sessions: store a credential instead.',
      datadog:
        'Uses the claude.ai connector: <strong>claude.ai → Settings → Connectors → Datadog</strong>. Its tools are named <code>claude_ai_Datadog</code>; the server name can also be the one <code>claude mcp list</code> shows, such as <code>claude.ai Datadog (2)</code>.',
      slack:
        'Uses the claude.ai connector: <strong>claude.ai → Settings → Connectors → Slack</strong>.',
    },
    // The words of a built-in connector's API URL: the example in its field where its card edits it —
    // the CI provider's API URL names its organization —, the service it is where its card shows it
    // read-only — a code host's, the hosted one only for now.
    apiUrl: {
      buildkite: 'https://api.buildkite.com/v2/organizations/<organization slug>',
      github: 'github.com',
      gitlab: 'gitlab.com',
    },
  },
  // The member's own MCP server fills no role: a rule of their Policy grants its tools to the agents
  // it names (D153).
  add: {
    title: 'Add an MCP server',
    description:
      'Any remote MCP server over HTTP, with a stored credential. It fills no role of a project: an agent reaches its tools only when a rule of your Policy allows them.',
    key: 'Key',
    keyDescription: 'lowercase, e.g. sentry',
    name: 'Name',
    url: 'URL',
    urlPlaceholder: 'https://…/mcp',
    authentication: 'Authentication',
    submit: 'Add',
  },
  // A site of a ticket tracker: the projects whose tracker URL is this site are read with its own
  // credential, the others with the built-in connector of the tracker.
  addSite: {
    title: 'Add a tracker site',
    description:
      'Another site of a ticket tracker, with its own credential: the projects that choose it as their Tickets are read on it, read-only.',
    tracker: 'Tracker',
    keyDescription: 'lowercase, e.g. jira-acme',
    url: 'Site URL',
    urlPlaceholder: 'https://your-other-site.atlassian.net',
    submit: 'Add the site',
  },
  // What a field the contract's schema refused needs, said beside it. The bounds are the schema's.
  invalid: {
    key: 'Use lowercase letters, digits and dashes, starting with a letter: never workflow or runner, the names of Tillerly’s own servers.',
    name: 'Write a name of up to {{max}} characters.',
    url: 'Write a full URL starting with https:// — http:// only for an address on this machine.',
    harnessServerName: 'Write up to {{max}} characters.',
  },
} as const;
