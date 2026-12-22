// The words of Policies (D153; by agent, D155), in the first language:
// what each agent may do — the code's grants and the member's Policy —, what its sessions were refused,
// and what the code always refuses.
export const policies = {
  page: {
    title: 'Policies',
    description:
      'What your agents may do, in every project of yours. The lines in grey are the code’s and always apply; yours can be removed.',
  },
  // A tab's count, said: the lines of the member's for its agent.
  tabs: {
    own_one: '{{count}} line of yours',
    own_other: '{{count}} lines of yours',
  },
  // A tab's first line: whether its agent runs commands.
  agentLine: {
    commands: 'Runs commands in its sandbox.',
    none: 'Runs no command: tools only.',
  },
  // What the agent's recent sessions were refused that a rule can allow.
  recent: {
    title: 'Refused recently',
    description_one: 'What its sessions of the last day were refused, that a rule can allow.',
    description_other:
      'What its sessions of the last {{count}} days were refused, that a rule can allow.',
    facts_one: '{{count}} session · {{when}}',
    facts_other: '{{count}} sessions · {{when}}',
    allow: 'Allow',
    lastRunLink: '{{facts}}: open its last session',
    // Until a session of the agent is refused something a rule can allow: the section stays, saying so.
    none: 'Nothing refused recently.',
  },
  // A section per kind; the tools by server.
  sections: {
    command: {
      title: 'Commands outside the sandbox',
      description: 'Run exactly as written, with every file and host of your machine in reach.',
      empty: 'None: every command runs in the sandbox.',
      add: 'Allow a command',
    },
    tool: {
      title: 'Tools',
      description: 'The MCP tools it may call, by server.',
      add: 'Allow a tool',
    },
    destination: {
      title: 'Network',
      // Beyond the public registries every session reaches (D202): a company's own registry, a
      // test database on this machine.
      description:
        "A host and a port its commands may reach beyond the public registries: your company's registry, a test database on this machine.",
      empty: 'None: only what the code allows.',
      add: 'Allow a host',
    },
    secret: {
      title: 'Command secrets',
      description:
        'A variable your machine fills before each session with what a command of yours prints. The command runs outside the sandbox, with your login, and the agent can read the value it prints.',
      empty: 'None: add one when an agent needs a token a command of yours prints.',
      add: 'Add a secret',
    },
  },
  // The servers of the tools.
  servers: {
    workflow: 'Tillerly',
    // What its tools do of the code host, they do on the person's machine.
    runner: 'Machine',
    connector: '{{key}}',
    more_one: '{{tools}} and {{count}} more',
    more_other: '{{tools}} and {{count}} more',
    code: 'code',
    yours: 'yours',
    show: 'Show the tools of {{server}}',
    alsoFor: 'also for {{agents}}',
  },
  // How a line names its target.
  targets: {
    allTools: 'every tool',
    tool: '{{connector}} · {{tool}}',
    destination: '{{host}}:{{port}}',
    secret: '${{variable}} ← {{command}}',
  },
  agents: {
    triage: 'Triage',
    resolver: 'Resolver',
    planner: 'Planner',
    publisher: 'Publisher',
  },
  // A line stored before a fixed limit refused it: the limit's words, from the API (D224).
  lines: {
    noLongerAllowed: 'No longer allowed, never sent to a session: {{reason}}',
  },
  remove: {
    label: 'Remove {{target}}',
    titles: { rule: 'Remove this rule?', secret: 'Remove this command secret?' },
    description: 'Your next sessions no longer get {{target}}, for {{agents}}.',
    confirm: 'Remove',
  },
  // The dialogs that add a rule or a command secret.
  form: {
    command: 'Command',
    commandHint:
      'The whole command, run exactly as written, such as gcloud auth print-access-token.',
    connector: 'Connector',
    chooseConnector: 'Choose a connector',
    toolHint: "The tool's name as its server calls it.",
    host: 'Host',
    hostHint: 'As your commands ask for it: nexus.acme.com, *.acme.com, localhost or 127.0.0.1.',
    port: 'Port',
    variable: 'Variable',
    variableHint: 'In capitals, such as GCP_TOKEN.',
    secretCommand: 'Command that prints it',
    alsoFor: 'Also for',
    submit: 'Allow',
    submitSecret: 'Add',
  },
  // The tools of a connector, read from its server when the dialog opens.
  picker: {
    tools: 'Tools',
    reading: 'Reading its tools from its server…',
    every: 'Every tool of this server',
    held: 'already allowed',
    byName: 'Another tool, by its name',
    integration: 'Its server could not be read: these are the tools the code knows of it.',
    misses: {
      harness_login:
        "Its server is reached through your harness's login: its tools can't be read here.",
      not_mcp: 'It is no MCP server: it has no tools to list.',
      no_url: 'It has no address: its tools cannot be read.',
      no_credential: 'Its credential is missing or expired: fix it on Settings › Connectors.',
      credential_refused: 'Its server refused its credential: fix it on Settings › Connectors.',
      unreachable: 'Its server did not answer: {{message}}',
    },
    chooseTools: 'Choose a tool, or type one by its name.',
  },
  invalid: {
    command:
      'At most {{words}} words and {{chars}} characters, one space apart, of letters, digits and . _ / @ : + = , % - only: no ; | & $ quotes nor redirection.',
    connectorId: 'Choose a connector.',
    tool: "A tool's name, or *.",
    host: 'A host in lower case of at most {{max}} characters, an IPv4 address, or *.domain.',
    port: 'A port from {{min}} to {{max}}.',
    variable: 'Capitals, digits and _, starting with a letter.',
    agents: 'Choose at least one agent.',
  },
  // What the code refuses whatever a rule says, in one sentence; its programs on demand.
  always: {
    title: 'Always refused',
    sentence:
      "Outside the sandbox: never these programs, a program of the repository (./…) or of a folder anyone writes (/tmp, a home), nor a chain of commands. Never your code host, Tillerly's port, the cloud's metadata or the hidden files. A list of names, not a fence: what a rule lets out is still confirmed on your machine.",
    show: 'See the programs',
    kinds: {
      git_and_shells: "git, the code hosts' CLIs and the shells",
      interpreters: 'Interpreters',
      program_runners: 'What runs another program',
      packages: 'Package managers and builds',
      editors: 'Editors and pagers',
      network: 'What reaches another machine',
      credentials: 'What reads your credentials',
    },
  },
} as const;
