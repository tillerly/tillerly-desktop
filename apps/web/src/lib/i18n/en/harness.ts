// The words of the harness feature, in the first language. They are the terms of CONTEXT.md:
// harness (the agent CLI a session runs on: Claude Code today), model, default model, plan usage.
// <code> is the markup of a sentence: a command stays inside the sentence a translator moves.
// No harness is named here (D105): {{harness}} is its name, and {{account}}, {{keyVendor}},
// {{keyConsole}}, {{apiKeyEnv}}, {{command}}, {{loginCommand}} and {{usageCommand}} are the names its
// plug-in gives (HarnessView.guidance, wordsOf) — names, not copy. A way that differs between
// harnesses (how the account logs in again, where the CLI is looked for) is one sentence per way.
export const harness = {
  page: {
    title: 'Harness',
    // Each member's own (D44): the harness, its CLI and the models are theirs, not the organization's.
    description: 'The agent CLI that runs your sessions, and the model it uses. Yours only.',
  },
  // The detail pane: what the account uses of its plan, and what the agents cost.
  detail: {
    open: 'Details',
    label: 'Plan usage and cost',
  },
  // The Harness row: every agent of the member runs on the harness in use.
  harnessRow: {
    title: 'Harness',
    hint: 'Every agent of yours runs with it.',
  },
  // What a harness says beside its name: of the one in use, whether the member's Runner found its CLI
  // and on which machine; of one not built yet, that it comes later.
  choice: {
    notChecked: 'not checked yet',
    notFound: 'not found',
    found: 'found',
    foundOn: 'found on {{machine}}',
    comingSoon: 'Coming soon',
  },
  // The harness in use: whether sessions can start on it, and where its CLI is.
  configuration: {
    notCheckedYet: 'Not checked yet',
    checkNow: 'Check now',
    cliLocation: 'CLI location',
    cliPath: 'Path to the CLI',
    // A path typed neither absolute nor under the home: the application never takes it.
    cliPathRefused: 'Write the whole path of the CLI: from /, or from your home as ~/.',
    // Not confirmed in the application's dialog, or refused.
    cliNotSaved: 'The path was not changed.',
    // In a browser: the path is the machine's own setting (D206).
    cliElsewhere: 'Open Tillerly Desktop on your machine to set it.',
    // What an empty path means: the Runner detects the CLI, in this order — by the harness's way
    // (HarnessCliLookup, CLI_LOOKUP).
    cliLookup: {
      // Never an editor's extension: the Runner does not run one (D176).
      path_then_installers:
        'Empty: the {{command}} in PATH, or where the {{harness}} installer put it.',
      path: 'Empty: the {{command}} in PATH.',
    },
    save: 'Save',
  },
  // The facts line under the title, one whole phrase each, the page puts a dot between them:
  // "Version 2.1.4 · /path/to/claude · checked 3 minutes ago on MacBook".
  facts: {
    version: 'Version {{version}}',
    path: '{{path}}',
    cliNotFound: 'CLI not found',
    // The machine is the member's Runner's: the check runs there, never on the service.
    // A check recorded before the Runner made the checks names none.
    checked: 'checked {{when}}',
    checkedOn: 'checked {{when}} on {{machine}}',
  },
  // Check and Refresh ask the member's Runner, which checks the harness and reads the usage on its
  // machine: why it cannot be asked now, or that it did not answer within a minute.
  // <runner> links to Settings › This machine.
  runner: {
    connecting: 'Your machine is connecting: it can be asked once it is online.',
    offline: 'Your machine is not connected: open Tillerly Desktop on it to ask it.',
    // The same in Tillerly Desktop's window, which runs on that machine: opening it is already done.
    notReadyHere: 'This machine is not ready yet: Tillerly gets it ready by itself, then asks it.',
    none: 'No machine yet: it checks the harness and reads the usage once <runner>Settings › This machine</runner> says it is ready.',
    silent: 'Your machine did not answer: try again.',
  },
  // The Account row: how the harness in use logs in.
  account: {
    title: 'Account',
    hint: 'The model sees what the agent reads, through this login.',
  },
  // The two ways the harness logs in, as the Account row names them: "Claude account login",
  // "Anthropic API key".
  authMode: {
    account: '{{account}} account login',
    api_key: '{{keyVendor}} API key',
  },
  auth: {
    // How the account logs in again, by the harness's way (HarnessLoginWay, ACCOUNT_LOGIN): a command
    // inside its CLI (Claude Code's /login), or a command run as it is.
    account: {
      in_cli:
        'The agents use the account you are logged in with in {{harness}}. To log in again, run <code>{{command}}</code> and use <code>{{loginCommand}}</code>.',
      command:
        'The agents use the account you are logged in with in {{harness}}. To log in again, run <code>{{loginCommand}}</code>.',
    },
    // {{apiKeyEnv}} is the variable the session reads (ANTHROPIC_API_KEY): a name, not copy.
    apiKey: 'The key is passed to each session as {{apiKeyEnv}}. Create it at {{keyConsole}}.',
    // The words of the credential form where the credential is the harness's.
    secret: 'API key',
    defaultLabel: '{{keyVendor}} API key',
  },
  // How much of each limit of the plan the account has used, as the harness tells it ({{usageCommand}}:
  // /usage of Claude Code, which runs no model): the agents count against the same limits
  // as the member.
  usage: {
    title: 'Plan usage',
    source: 'From {{usageCommand}} of {{harness}}',
    shared: 'The agents use the same limits as everything you do with this account.',
    refresh: 'Refresh',
    // The last reading failed: the windows shown, if any, are the ones read before.
    notRead: 'Could not read the usage',
    used: '{{percent}}% used',
    // The name of a bar for a screen reader: the limit and how much of it is used.
    windowLabel: '{{label}}: {{percent}}% used',
    // {{when}} is worded by the harness ("Oct 3, 9am (Europe/Rome)").
    resets: 'Resets {{when}}',
    read: 'Read {{when}}',
    // The Runner reads it when it connects, and every 5 minutes.
    unread: 'Not read yet: your machine reads it when it connects, and every 5 minutes.',
    details: 'What uses the limits',
  },
  // The Models row: each model enabled or not for the member, one of them the default — the
  // model of every agent, which cannot be turned off.
  models: {
    title: 'Models',
    hint: 'Enable the ones you want. The default is the model of every agent.',
    empty: 'No models',
    default: 'Default',
    makeDefault: 'Make default',
    makeDefaultLabel: 'Make {{name}} the default',
    enable: 'Enable {{name}}',
  },
} as const;
