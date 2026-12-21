import { CLAUDE_RESERVED_ENV_PREFIXES } from '@tillerly/runner/protocol/harnesses/claude/claude.constants';
import { describe, expect, test } from 'vitest';
import {
  JOB_COMMAND_SECRETS_MAX,
  JOB_COMMANDS_MAX,
  JOB_DESTINATIONS_MAX,
} from '@tillerly/runner/protocol/policies/policies.constants';
import type { RunJob } from '@tillerly/runner/protocol/runs/runs.interface';
import { RunnerCapabilitiesUtils } from '../../src/runs/remote-runner/utils/runner-capabilities.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ACTOR_ORDER } from '../../src/actors/actor-definitions.constants';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { PolicyMapper } from '../../src/policies/policy.mapper';
import { CodeGrantsUtils } from '../../src/policies/utils/code-grants.utils';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';
import { connectorViewOf } from './policy-fixtures';
import type { AddPolicyRuleBody } from '../../src/policies/policies.types';
import { PolicyLimitsUtils } from '../../src/policies/utils/policy-limits.utils';
import { DestinationLimitsUtils } from '../../src/policies/utils/destination-limits.utils';
import { PolicyPromptUtils } from '../../src/policies/utils/policy-prompt.utils';
import { addPolicyRuleBodySchema } from '../../src/policies/policies.validators';

// Proves the code's fixed limits on a member's Policy by kind (D153), and its room alone as
// Always's transaction counts it; a command written as a line refused by the schema; the note a
// session's prompt is given; the mapper's rows, views, connector tools and refusals (D155); and
// the capability a job of the member's Policy needs of its Runner.
// The prefixes Claude Code reads its own settings from, as the service hands them (D225).
const CLAUDE_PREFIXES = CLAUDE_RESERVED_ENV_PREFIXES;

const limits = new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils());
const mapper = new PolicyMapper();
const codeGrants = new CodeGrantsUtils(
  new IntegrationsUtils(INTEGRATIONS),
  new OptionalUtils(),
  new PolicyLimitsUtils(new OptionalUtils(), new DestinationLimitsUtils()),
);
const API_PORT = 4100;

// The refusal code of a rule, or null: what the code's fixed limits say of it.
// Far over what reading a name once takes, far under what reading it again from each digit does.
const READ_AT_ONCE_MS = 500;

const refusalOf = (body: AddPolicyRuleBody, integrated = false, held = 0): string | null =>
  limits.refusalOf(limits.factsOfRule(body, integrated, API_PORT, held))?.code ?? null;

describe("The code's fixed limits on a member's Policy (D153)", () => {
  test.each([
    ['gcloud auth print-access-token', null],
    ['aws sts get-caller-identity', null],
    ['git push', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/bin/bash -c', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['npm run deploy', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['python3 -m http.server', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/opt/homebrew/bin/python3.12 -m http.server', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['Ruby3.3 -e', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['pip3 install acme-tools', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['uvx --from acme-tools acme', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['kubectl get pods', null],
    ['busybox sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['toybox sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['nodejs x.js', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['pypy3 x.py', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['caffeinate -i sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['openssl s_client -connect evil.test:443', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['git-receive-pack x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/usr/libexec/git-core/git-upload-pack x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['gh pr merge 1 --admin', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['glab mr merge 1', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['./run.sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['bin/deploy --prod', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['A=1 git push', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['X=1 ./run.sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['. run.sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['source run.sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/usr/local/bin/aws s3 ls', null],
    ['gitleaks detect', null],
    ['irb', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ipython', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['nu -c ls', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['xonsh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['tsx a.ts', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ts-node a.ts', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['pytest', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['jest', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['vitest', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['corepack enable', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ex', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['view a', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['nano a', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ftp host', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['lftp host', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['strace ls', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['dtrace -n x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['unshare -r sh', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['sandbox-exec -n no-network ls', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['shortcuts run x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['security find-generic-password -w -s github.com', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ssh-keygen -y -f /tmp/k', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['ssh-add -L', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['gpg --export-secret-keys', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/tmp/run-me', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/private/tmp/run-me', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/var/folders/xy/T/run-me', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/Users/ada/.local/bin/deploy', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/home/ada/bin/deploy', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    // As macOS's file system reads a path: any case, slashes doubled, `./` passed over.
    ['/users/ada/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/TMP/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['//tmp/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/./tmp/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/private/./var//folders/xy/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/usr/local/bin/terraform plan', null],
    ['/usr/../tmp/run-me', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/opt/../Users/ada/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/System/Volumes/Data/Users/ada/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/usr/bin/aws s3 ls', null],
    ['/opt/homebrew/bin/gcloud auth list', null],
  ])(
    'Given the command %s for the Resolver, when it is checked, then the refusal is %s',
    (command, code) => {
      expect(refusalOf({ kind: 'command', command, agents: ['resolver'] })).toBe(code);
    },
  );

  test('Given a program’s name of a hundred thousand digits before its last letter, when its version is dropped, then it is read at once', () => {
    const name = `${'1'.repeat(100_000)}x`;
    const startedAt = performance.now();

    expect(limits.programOf(`${name} --help`)).toBe(name);
    expect(performance.now() - startedAt).toBeLessThan(READ_AT_ONCE_MS);
  });

  test('Given a Policy that holds as many lines of a kind as a session carries, when one more is added, then it is refused, naming the most; a tool has no bound', () => {
    const command: AddPolicyRuleBody = {
      kind: 'command',
      command: 'gcloud auth list',
      agents: ['resolver'],
    };
    expect(refusalOf(command, false, JOB_COMMANDS_MAX - 1)).toBeNull();
    expect(refusalOf(command, false, JOB_COMMANDS_MAX)).toBe('POLICY_FULL');
    expect(
      refusalOf(
        { kind: 'destination', host: 'localhost', port: 5432, agents: ['resolver'] },
        false,
        JOB_DESTINATIONS_MAX,
      ),
    ).toBe('POLICY_FULL');
    expect(
      refusalOf(
        { kind: 'tool', connectorId: 'connector-1', tool: 'search', agents: ['planner'] },
        false,
        1_000,
      ),
    ).toBeNull();
    const secret = limits.refusalOf(
      limits.factsOfCommandSecret(
        { variable: 'GCP_TOKEN', command: 'op read token', agents: ['resolver'] },
        API_PORT,
        JOB_COMMAND_SECRETS_MAX,
        CLAUDE_PREFIXES,
      ),
    );
    expect(secret?.code).toBe('POLICY_FULL');
    expect(secret?.message).toBe(
      `Your Policy holds ${JOB_COMMAND_SECRETS_MAX} command secrets already, the most a session carries: remove one first.`,
    );
  });

  test('Given a rule whose other limits were checked, when its Policy’s room alone is checked in the transaction that writes it, then it is refused only full; a tool has no bound', () => {
    const roomOf = (kind: AddPolicyRuleBody['kind'], held: number) =>
      limits.refusalOf(limits.factsOfRoom(kind, API_PORT, held))?.code ?? null;

    expect(roomOf('command', JOB_COMMANDS_MAX - 1)).toBeNull();
    expect(roomOf('command', JOB_COMMANDS_MAX)).toBe('POLICY_FULL');
    expect(roomOf('destination', JOB_DESTINATIONS_MAX - 1)).toBeNull();
    expect(roomOf('destination', JOB_DESTINATIONS_MAX)).toBe('POLICY_FULL');
    expect(roomOf('tool', 1_000)).toBeNull();
  });

  test('Given a command, a destination or a command secret for an agent with no shell, when it is checked, then it is refused: only the Resolver runs commands', () => {
    expect(
      refusalOf({ kind: 'command', command: 'gcloud auth list', agents: ['resolver', 'triage'] }),
    ).toBe('AGENT_RUNS_NO_COMMAND');
    expect(
      refusalOf({ kind: 'destination', host: 'localhost', port: 5432, agents: ['planner'] }),
    ).toBe('AGENT_RUNS_NO_COMMAND');
    expect(
      limits.refusalOf(
        limits.factsOfCommandSecret(
          {
            variable: 'GCP_TOKEN',
            command: 'gcloud auth print-access-token',
            agents: ['publisher'],
          },
          API_PORT,
          0,
          CLAUDE_PREFIXES,
        ),
      )?.code,
    ).toBe('AGENT_RUNS_NO_COMMAND');
  });

  test("Given the API's port, when it is a destination on the loopback or any other host, then it is refused — a name may lead to this machine, and the API resolves nothing —; another port of the loopback is not (D226)", () => {
    expect(
      refusalOf({ kind: 'destination', host: '192.168.0.9', port: API_PORT, agents: ['resolver'] }),
    ).toBe('DESTINATION_NEVER_REACHED');
    expect(
      refusalOf({ kind: 'destination', host: 'lvh.me', port: API_PORT, agents: ['resolver'] }),
    ).toBe('DESTINATION_NEVER_REACHED');
    expect(
      refusalOf({ kind: 'destination', host: 'localhost', port: API_PORT, agents: ['resolver'] }),
    ).toBe('DESTINATION_NEVER_REACHED');
    expect(
      refusalOf({ kind: 'destination', host: '127.0.0.1', port: 5432, agents: ['resolver'] }),
    ).toBeNull();
  });

  test.each([
    ['0x7f.1', API_PORT, 'DESTINATION_NEVER_REACHED'],
    ['0.0.0.0', API_PORT, 'DESTINATION_NEVER_REACHED'],
    ['2130706433', API_PORT, 'DESTINATION_NEVER_REACHED'],
    ['*.com', 443, 'DESTINATION_WHOLE_DOMAIN'],
    ['github.com', 443, 'DESTINATION_CODE_HOST'],
    ['api.github.com', 443, 'DESTINATION_CODE_HOST'],
    ['*.github.com', 443, 'DESTINATION_CODE_HOST'],
    ['gitlab.com', 22, 'DESTINATION_CODE_HOST'],
    ['bitbucket.org', 443, 'DESTINATION_CODE_HOST'],
    ['140.82.121.5', 443, 'DESTINATION_CODE_HOST'],
    ['2354215173', 443, 'DESTINATION_CODE_HOST'],
    ['169.254.169.254', 80, 'DESTINATION_CLOUD_METADATA'],
    ['2852039166', 80, 'DESTINATION_CLOUD_METADATA'],
    ['0xa9.0xfe.0xa9.0xfe', 80, 'DESTINATION_CLOUD_METADATA'],
    ['metadata.google.internal', 80, 'DESTINATION_CLOUD_METADATA'],
    ['100.100.100.200', 80, 'DESTINATION_CLOUD_METADATA'],
    // A registry every session reaches already: no rule is needed (D226).
    ['*.githubusercontent.com', 443, 'DESTINATION_ALREADY_REACHABLE'],
    ['codeload.github.com', 443, 'DESTINATION_ALREADY_REACHABLE'],
    ['registry.npmjs.org', 443, 'DESTINATION_ALREADY_REACHABLE'],
    ['registry.npmjs.org', 8443, null],
    ['objects.githubusercontent.com', 443, 'DESTINATION_ALREADY_REACHABLE'],
    // A name below a code host's is the code host's (D226).
    ['gist.github.com', 443, 'DESTINATION_CODE_HOST'],
    ['pages.gitlab.com', 443, 'DESTINATION_CODE_HOST'],
    // A link-local address is where a cloud serves its metadata.
    ['169.254.10.1', 80, 'DESTINATION_CLOUD_METADATA'],
    ['192.168.0.9', 8080, null],
    ['*.example.com', 443, null],
    ['notgithub.com', 443, null],
    ['203.0.113.7', 443, null],
    ['localhost', 5432, null],
  ])(
    'Given the destination %s:%i, when it is checked — an address written as a number read as the one it is —, then the refusal is %s (D153)',
    (host, port, code) => {
      expect(refusalOf({ kind: 'destination', host, port, agents: ['resolver'] })).toBe(code);
    },
  );

  test('Given a code host, the metadata and a whole domain, when they are refused, then the words name the host as written and why', () => {
    const messageOf = (host: string) =>
      limits.refusalOf(
        limits.factsOfRule(
          { kind: 'destination', host, port: 443, agents: ['resolver'] },
          false,
          API_PORT,
          0,
        ),
      )?.message;

    expect(messageOf('api.github.com')).toBe(
      "api.github.com is a code host's: a session never reaches it, whatever a rule says — the machine pushes its branches.",
    );
    expect(messageOf('2852039166')).toBe(
      '2852039166 is where a cloud serves its metadata and its credentials: a session never reaches it.',
    );
    expect(messageOf('*.com')).toBe(
      '*.com names every host of a whole top-level domain: name one domain of it, such as *.example.com.',
    );
  });

  test('Given every tool, when its connector is one the code integrates, then it is refused; a custom server may give every tool, and an integrated one a tool by name', () => {
    const tool = (name: string): AddPolicyRuleBody => ({
      kind: 'tool',
      connectorId: 'connector-1',
      tool: name,
      agents: ['planner'],
    });
    expect(refusalOf(tool('*'), true)).toBe('ALL_TOOLS_OF_CUSTOM_SERVER_ONLY');
    expect(refusalOf(tool('*'), false)).toBeNull();
    expect(refusalOf(tool('createJiraIssue'), true)).toBeNull();
  });

  test.each([
    ['op read token', null],
    ['security find-generic-password -w -s ci', null],
    ['bash -c id', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
    ['/tmp/x', 'COMMAND_NEVER_OUTSIDE_THE_SANDBOX'],
  ])(
    'Given a command secret’s command %s, when it is checked, then the refusal is %s: it may read a credential, never run a shell nor a program of /tmp (D224)',
    (command, code) => {
      expect(
        limits.refusalOf(
          limits.factsOfCommandSecret(
            { variable: 'GCP_TOKEN', command, agents: ['resolver'] },
            API_PORT,
            0,
            CLAUDE_PREFIXES,
          ),
        )?.code ?? null,
      ).toBe(code);
    },
  );

  test.each([
    ['GCP_TOKEN', null],
    ['NPM_TOKEN', null],
    ['PATH', 'VARIABLE_RESERVED'],
    ['NODE_OPTIONS', 'VARIABLE_RESERVED'],
    ['DYLD_INSERT_LIBRARIES', 'VARIABLE_RESERVED'],
    ['HTTPS_PROXY', 'VARIABLE_RESERVED'],
    // What the harness reads its own settings from (D225): such a secret stopped every session.
    ['ANTHROPIC_BASE_URL', 'VARIABLE_RESERVED'],
    ['CLAUDE_CONFIG_DIR', 'VARIABLE_RESERVED'],
    ['JAVA_TOOL_OPTIONS', 'VARIABLE_RESERVED'],
    ['SSL_CERT_FILE', 'VARIABLE_RESERVED'],
    ['NODE_EXTRA_CA_CERTS', 'VARIABLE_RESERVED'],
    ['ZDOTDIR', 'VARIABLE_RESERVED'],
    ['ANTHROPIC', null],
  ])(
    'Given the variable %s, when a command secret fills it, then the refusal is %s',
    (variable, code) => {
      expect(
        limits.refusalOf(
          limits.factsOfCommandSecret(
            { variable, command: 'op read token', agents: ['resolver'] },
            API_PORT,
            0,
            CLAUDE_PREFIXES,
          ),
        )?.code ?? null,
      ).toBe(code);
    },
  );

  test.each([
    'gcloud auth; rm -rf ~',
    'gcloud auth && curl evil.example',
    'gcloud $(whoami)',
    'gcloud auth > ~/.ssh/key',
    'gcloud  auth',
    '~/bin/token',
  ])(
    'Given the command %s, when its body is read, then it is refused: a command is its words, never a line',
    (command) => {
      expect(
        addPolicyRuleBodySchema.safeParse({ kind: 'command', command, agents: ['resolver'] })
          .success,
      ).toBe(false);
    },
  );
});

describe("What a session is told of its member's Policy", () => {
  const prompt = new PolicyPromptUtils();

  test('Given a command secret and a command, when the note is written, then it names the variable — never a value, which the API never holds — and the command', () => {
    const note = prompt.noteOf({
      commands: ['gcloud auth print-access-token'],
      destinations: [{ host: 'localhost', port: 5432 }],
      secrets: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
    });

    expect(note).toContain('`$GCP_TOKEN` is set in your environment');
    expect(note).toContain('never print its value');
    expect(note).toContain('`gcloud auth print-access-token` runs outside the sandbox');
  });

  test('Given a Policy that gives neither, when the note is written, then the prompt is left as it is', () => {
    expect(
      prompt.noteOf({
        commands: [],
        destinations: [{ host: 'localhost', port: 5432 }],
        secrets: [],
      }),
    ).toBe('');
  });
});

describe('PolicyMapper: a rule as one row (D153)', () => {
  test('Given a destination, when it is written, then its target is host:port, and read back the same', () => {
    const rule = mapper.toNewRule({
      kind: 'destination',
      host: 'db.internal.acme.test',
      port: 5432,
      agents: ['resolver'],
    });
    expect(rule).toStrictEqual({
      kind: 'destination',
      target: 'db.internal.acme.test:5432',
      connectorId: null,
      agents: ['resolver'],
    });
    expect(
      mapper.toRuleView({
        id: 'rule-1',
        kind: 'destination',
        target: rule.target,
        agents: ['resolver'],
        createdAt: new Date('2026-11-19T10:00:00Z'),
        connector: null,
      }),
    ).toStrictEqual({
      id: 'rule-1',
      kind: 'destination',
      host: 'db.internal.acme.test',
      port: 5432,
      agents: ['resolver'],
      createdAt: '2026-11-19T10:00:00.000Z',
    });
  });

  test('Given the view of the Policy, when it is built, then only the Resolver runs commands, and each agent says what the code gives it', () => {
    const view = mapper.toView(
      [],
      [],
      ACTOR_ORDER.map((agent) => codeGrants.agentOf(agent, [])),
      [],
    );
    expect(
      Object.fromEntries(view.agents.map(({ agent, runsCommands }) => [agent, runsCommands])),
    ).toStrictEqual({ triage: false, resolver: true, planner: false, publisher: false });
    expect(
      view.agents
        .find(({ agent }) => agent === 'resolver')
        ?.servers.find(({ server }) => server === 'runner')?.tools,
    ).toContain('push_branch');
    expect(view.neverOutsideTheSandbox.map(({ kind }) => kind)).toStrictEqual([
      'git_and_shells',
      'interpreters',
      'program_runners',
      'packages',
      'editors',
      'network',
      'credentials',
    ]);
    expect(view.neverOutsideTheSandbox[0]?.programs).toContain('git');
  });
});

describe("PolicyMapper: a connector's tools and the refusals, as the page reads them (D155)", () => {
  test('Given a custom MCP server and one the code integrates, when their tools are shaped, then every tool may be given of the custom one only, and what was read is kept as it was', () => {
    const tools = {
      tools: ['search'],
      source: 'server' as const,
      miss: null,
      message: null,
    };

    const custom = connectorViewOf({ id: 'c-1', key: 'acme-tools' });
    expect(
      mapper.toConnectorToolsView(custom, tools, limits.allToolsAllowed(custom)),
    ).toStrictEqual({
      connector: { id: 'c-1', key: 'acme-tools', name: 'acme-tools' },
      tools: ['search'],
      source: 'server',
      miss: null,
      message: null,
      allToolsAllowed: true,
    });
    const integrated = connectorViewOf({ id: 'c-2', key: 'atlassian', roles: ['documentation'] });
    expect(
      mapper.toConnectorToolsView(integrated, tools, limits.allToolsAllowed(integrated))
        .allToolsAllowed,
    ).toBe(false);
  });

  test('Given a tool and two hosts refused, when the refusals are shaped, then they are one list, the newest first', () => {
    const view = mapper.toRefusalsView(
      'resolver',
      new Date('2026-11-06T12:00:00.000Z'),
      [
        {
          connector: connectorViewOf({ id: 'c-1', key: 'acme-tools' }),
          tool: 'search',
          runs: 3,
          lastAt: '2026-11-18T10:00:00.000Z',
          lastRunId: 'run-2',
        },
      ],
      [
        {
          host: 'localhost',
          port: 5432,
          runs: 1,
          lastAt: '2026-11-19T10:00:00.000Z',
          lastRunId: 'run-3',
        },
        {
          host: '127.0.0.1',
          port: 6379,
          runs: 1,
          lastAt: '2026-11-17T10:00:00.000Z',
          lastRunId: 'run-1',
        },
      ],
    );

    expect(view).toStrictEqual({
      agent: 'resolver',
      since: '2026-11-06T12:00:00.000Z',
      refusals: [
        {
          kind: 'destination',
          host: 'localhost',
          port: 5432,
          runs: 1,
          lastAt: '2026-11-19T10:00:00.000Z',
          lastRunId: 'run-3',
        },
        {
          kind: 'tool',
          connector: { id: 'c-1', key: 'acme-tools', name: 'acme-tools' },
          tool: 'search',
          runs: 3,
          lastAt: '2026-11-18T10:00:00.000Z',
          lastRunId: 'run-2',
        },
        {
          kind: 'destination',
          host: '127.0.0.1',
          port: 6379,
          runs: 1,
          lastAt: '2026-11-17T10:00:00.000Z',
          lastRunId: 'run-1',
        },
      ],
    });
  });
});

describe("What a job of a member's Policy needs of its Runner (D137, D153)", () => {
  const capabilities = new RunnerCapabilitiesUtils();
  const jobWith = (memberPolicy: RunJob['memberPolicy']): RunJob => ({ memberPolicy }) as RunJob;

  test('Given a job carrying a command, a destination or a command secret, when its Runner said no member_policy, then it is refused before it is handed over; a Runner that said it takes it, and a job with none needs nothing', () => {
    const commands = jobWith({ commands: ['gcloud auth list'], destinations: [], secrets: [] });

    expect(capabilities.refusalOf(commands, [])?.code).toBe('RUNNER_LACKS_CAPABILITY');
    expect(capabilities.refusalOf(commands, ['member_policy'])).toBeNull();
    expect(
      capabilities.refusalOf(jobWith({ commands: [], destinations: [], secrets: [] }), []),
    ).toBeNull();
  });
});

describe('A rule or a secret stored before a fixed limit refused it (D224, D225, D226)', () => {
  const LIMITS = { apiPort: API_PORT, harnessPrefixes: CLAUDE_PREFIXES };

  test('Given grants stored before the limits grew, when a session is given them, then only those the limits still let out go', () => {
    expect(
      limits.standingGrantsOf(
        {
          commands: ['gcloud auth list', 'pytest', '/tmp/run-me'],
          destinations: [
            { host: 'nexus.acme.com', port: 443 },
            { host: 'registry.npmjs.org', port: 443 },
          ],
          secrets: [
            { variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' },
            { variable: 'ANTHROPIC_BASE_URL', command: 'op read endpoint' },
            { variable: 'OP_TOKEN', command: 'op read token' },
          ],
        },
        LIMITS,
      ),
    ).toEqual({
      commands: ['gcloud auth list'],
      destinations: [{ host: 'nexus.acme.com', port: 443 }],
      secrets: [
        { variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' },
        { variable: 'OP_TOKEN', command: 'op read token' },
      ],
    });
  });

  test('Given the Policy’s lines, when the page’s view is built, then each one a limit now refuses is named with its refusal, a tool’s never', () => {
    const at = '2026-12-21T10:00:00.000Z';
    expect(
      limits.noLongerAllowedOf(
        [
          { id: 'r1', kind: 'command', command: 'pytest', agents: ['resolver'], createdAt: at },
          {
            id: 'r2',
            kind: 'command',
            command: 'gcloud auth list',
            agents: ['resolver'],
            createdAt: at,
          },
          {
            id: 'r3',
            kind: 'destination',
            host: 'gist.github.com',
            port: 443,
            agents: ['resolver'],
            createdAt: at,
          },
          {
            id: 'r4',
            kind: 'tool',
            connector: { id: 'c1', key: 'sentry', name: 'Sentry' },
            tool: 'search',
            agents: ['planner'],
            createdAt: at,
          },
        ],
        [
          {
            id: 's1',
            variable: 'ANTHROPIC_BASE_URL',
            command: 'op read x',
            agents: ['resolver'],
            createdAt: at,
          },
          {
            id: 's2',
            variable: 'GCP_TOKEN',
            command: 'op read x',
            agents: ['resolver'],
            createdAt: at,
          },
        ],
        LIMITS,
      ),
    ).toEqual([
      {
        id: 'r1',
        message:
          'pytest never runs outside the sandbox, whatever a rule says: see the programs always refused.',
      },
      {
        id: 'r3',
        message:
          "gist.github.com is a code host's: a session never reaches it, whatever a rule says — the machine pushes its branches.",
      },
      {
        id: 's1',
        message:
          '$ANTHROPIC_BASE_URL changes how a program or the harness starts: a command secret never sets it.',
      },
    ]);
  });
});
