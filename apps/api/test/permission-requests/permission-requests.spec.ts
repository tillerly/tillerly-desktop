import { describe, expect, test } from 'vitest';
import type { PermissionKind } from '@tillerly/runner/protocol/policies/policies.types';
import type { ActorType } from '../../src/actors/actors.types';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { PermissionRequestMapper } from '../../src/permission-requests/permission-request.mapper';
import type {
  PermissionAnswerFacts,
  PermissionRequestRecord,
} from '../../src/permission-requests/permission-requests.interface';
import type { PermissionRequestStatus } from '../../src/permission-requests/permission-requests.types';
import type { PermissionRequestRow } from '../../src/permission-requests/prisma/prisma-permission-request.types';
import { AlwaysRuleUtils } from '../../src/permission-requests/utils/always-rule.utils';
import { PermissionAnswerRulesUtils } from '../../src/permission-requests/utils/permission-answer-rules.utils';
import { SlotNameUtils } from '../../src/runs/utils/slot-name.utils';
import { connectorViewOf } from '../policies/policy-fixtures';

// The Permission requests' utils and mapper (D154): the rule Always writes, by the request's
// kind; what an answer is refused on, in order; a row read as the dashboard's view.

const always = new AlwaysRuleUtils(
  new ConnectorNamesUtils(
    new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
  ),
  new OptionalUtils(),
);
const answers = new PermissionAnswerRulesUtils();
const mapper = new PermissionRequestMapper(new SlotNameUtils(), new OptionalUtils());

// A custom MCP server stored with a credential: its server is its key; one whose name begins with
// its: acme's tools are mcp__acme__*, acme-docs' mcp__acme-docs__*.
const ACME = connectorViewOf({ id: 'c-acme', key: 'acme' });
const ACME_DOCS = connectorViewOf({ id: 'c-acme-docs', key: 'acme-docs' });

// What a case sets of a request; the rest as a resolver's running session on Claude Code asks it.
interface RequestFixture {
  kind: PermissionKind;
  target: string;
  actorType?: ActorType;
  harnessKey?: string | null;
  status?: PermissionRequestStatus;
  runStatus?: PermissionRequestRecord['run']['status'];
  memberId?: string;
}

const requestOf = (fixture: RequestFixture): PermissionRequestRecord => ({
  id: 'request-1',
  runId: 'run-1',
  memberId: fixture.memberId ?? 'member-dev',
  kind: fixture.kind,
  target: fixture.target,
  detail: null,
  status: fixture.status ?? 'pending',
  answer: null,
  askedAt: '2026-11-21T10:00:00.000Z',
  answeredAt: null,
  run: {
    actorType: fixture.actorType ?? 'resolver',
    slot: 2,
    harnessKey: fixture.harnessKey === undefined ? 'claude' : fixture.harnessKey,
    status: fixture.runStatus ?? 'running',
    ticketKeys: ['ACME-412'],
  },
});

const VIEWER = { tenantId: 'org-acme', memberId: 'member-dev' };

const factsOf = (
  request: PermissionRequestRecord | null,
  answer: PermissionAnswerFacts['answer'] = 'once',
  rule: PermissionAnswerFacts['always'] = null,
): PermissionAnswerFacts => ({ id: 'request-1', viewer: VIEWER, request, answer, always: rule });

describe('AlwaysRuleUtils: the rule a Permission request answered Always becomes (D154)', () => {
  test('Given a command as a rule writes it, when its rule is read, then it is the command, for the run’s agent', () => {
    expect(
      always.ruleOf({
        request: requestOf({ kind: 'command', target: 'gcloud auth print-access-token' }),
        connectors: [],
      }),
    ).toStrictEqual({
      kind: 'command',
      command: 'gcloud auth print-access-token',
      agents: ['resolver'],
    });
  });

  test.each(['gcloud auth list && rm -rf ~', 'echo "$TOKEN"', 'cat ~/.ssh/id_rsa > out'])(
    'Given the command %s, which no rule writes, when its rule is read, then there is none',
    (target) => {
      expect(
        always.ruleOf({ request: requestOf({ kind: 'command', target }), connectors: [] }),
      ).toBe(null);
    },
  );

  test('Given a destination host:port, when its rule is read, then it names the host and the port', () => {
    expect(
      always.ruleOf({
        request: requestOf({ kind: 'destination', target: 'localhost:5432' }),
        connectors: [],
      }),
    ).toStrictEqual({ kind: 'destination', host: 'localhost', port: 5432, agents: ['resolver'] });
  });

  test.each(['localhost', 'localhost:99999', ':443', 'a host:80'])(
    'Given the destination %s, which is no host:port a rule names, when its rule is read, then there is none',
    (target) => {
      expect(
        always.ruleOf({ request: requestOf({ kind: 'destination', target }), connectors: [] }),
      ).toBe(null);
    },
  );

  test('Given a tool of acme-docs, whose server’s name begins with acme’s, when its rule is read, then it is the tool of the connector that leaves the fewest characters', () => {
    expect(
      always.ruleOf({
        request: requestOf({
          kind: 'tool',
          target: 'mcp__acme-docs__search',
          actorType: 'planner',
        }),
        connectors: [ACME, ACME_DOCS],
      }),
    ).toStrictEqual({
      kind: 'tool',
      connectorId: 'c-acme-docs',
      tool: 'search',
      agents: ['planner'],
    });
  });

  test('Given a tool of no connector of the member’s, or a run whose harness is not known, when its rule is read, then there is none', () => {
    expect(
      always.ruleOf({
        request: requestOf({ kind: 'tool', target: 'mcp__globex__search' }),
        connectors: [ACME],
      }),
    ).toBe(null);
    expect(
      always.ruleOf({
        request: requestOf({ kind: 'tool', target: 'mcp__acme__search', harnessKey: null }),
        connectors: [ACME],
      }),
    ).toBe(null);
  });
});

describe('PermissionAnswerRulesUtils: what an answer is refused on', () => {
  test('Given a pending request of the viewer’s whose run runs, when it is answered once, then nothing refuses it', () => {
    expect(answers.refusalOf(factsOf(requestOf({ kind: 'command', target: 'ls' })))).toBe(null);
  });

  test.each([
    ['no request of the organization', null, 'PERMISSION_REQUEST_NOT_FOUND'],
    [
      'a teammate’s',
      requestOf({ kind: 'command', target: 'ls', memberId: 'member-teammate' }),
      'PERMISSION_REQUEST_NOT_YOURS',
    ],
    [
      'one answered already',
      requestOf({ kind: 'command', target: 'ls', status: 'denied' }),
      'PERMISSION_REQUEST_ANSWERED',
    ],
    [
      'one closed with its run',
      requestOf({ kind: 'command', target: 'ls', status: 'closed', runStatus: 'cancelled' }),
      'PERMISSION_REQUEST_SESSION_ENDED',
    ],
    [
      'one whose run ended, not closed yet',
      requestOf({ kind: 'command', target: 'ls', runStatus: 'succeeded' }),
      'PERMISSION_REQUEST_SESSION_ENDED',
    ],
  ])('Given %s, when it is answered, then it is refused %s', (_, request, code) => {
    expect(answers.refusalOf(factsOf(request))?.code).toBe(code);
  });

  test('Given a request whose target names no rule, when it is answered always, then it is refused PERMISSION_ALWAYS_NOT_OFFERED; answered once, it is not', () => {
    const request = requestOf({ kind: 'tool', target: 'mcp__globex__search' });

    expect(answers.refusalOf(factsOf(request, 'always'))?.code).toBe(
      'PERMISSION_ALWAYS_NOT_OFFERED',
    );
    expect(answers.refusalOf(factsOf(request, 'session'))).toBe(null);
  });
});

describe('PermissionRequestMapper (D154)', () => {
  const row: PermissionRequestRow = {
    id: 'request-1',
    runId: 'run-1',
    memberId: 'member-dev',
    kind: 'command',
    target: 'gcloud auth print-access-token',
    detail: null,
    status: 'allowed',
    answer: 'always',
    askedAt: new Date('2026-11-21T10:00:00.000Z'),
    answeredAt: new Date('2026-11-21T10:03:00.000Z'),
    run: {
      slot: 2,
      harnessKey: 'claude',
      status: 'running',
      actor: { type: 'resolver' },
      tickets: [{ ticket: { key: 'ACME-9' } }, { ticket: { key: 'ACME-412' } }],
    },
  };

  test('Given a row, when it is read as the dashboard’s view, then every field is there: its session’s slot by name, its tickets in order, the dates as ISO strings', () => {
    expect(mapper.toView(mapper.toRecord(row), true)).toStrictEqual({
      id: 'request-1',
      runId: 'run-1',
      actorType: 'resolver',
      slot: 2,
      slotName: 'Resolver 2',
      ticketKeys: ['ACME-412', 'ACME-9'],
      kind: 'command',
      target: 'gcloud auth print-access-token',
      detail: null,
      status: 'allowed',
      answer: 'always',
      askedAt: '2026-11-21T10:00:00.000Z',
      answeredAt: '2026-11-21T10:03:00.000Z',
      alwaysOffered: true,
    });
  });

  test('Given a request asked, when it is announced, then the event names it and its member, its subject its first ticket', () => {
    expect(
      mapper.toAsked(mapper.toRecord(row), { tenantId: 'org-acme', memberId: 'member-dev' }),
    ).toStrictEqual({
      subjectKey: 'ACME-412',
      tenantId: 'org-acme',
      event: {
        name: 'PermissionRequestAsked',
        payload: { permissionRequestId: 'request-1', memberId: 'member-dev' },
      },
    });
  });

  test.each([
    ['once', 'allowed'],
    ['session', 'allowed'],
    ['always', 'allowed'],
    ['deny', 'denied'],
  ] as const)(
    'Given the answer %s, when its write is read, then the request is %s',
    (answer, status) => {
      const at = new Date('2026-11-21T10:03:00.000Z');

      expect(mapper.toAnswerData(answer, at)).toStrictEqual({ status, answer, answeredAt: at });
    },
  );

  test('Given an answered row, when it is read for the Runner’s stream, then it is the run, the request and the answer; an unanswered one is none', () => {
    expect(mapper.toAnswered({ id: 'request-1', runId: 'run-1', answer: 'deny' })).toStrictEqual([
      { runId: 'run-1', requestId: 'request-1', answer: 'deny' },
    ]);
    expect(mapper.toAnswered({ id: 'request-1', runId: 'run-1', answer: null })).toStrictEqual([]);
    expect(
      mapper.toAnsweredEvent({ runId: 'run-1', requestId: 'request-1', answer: 'once' }),
    ).toStrictEqual({
      type: 'permission-answered',
      data: { runId: 'run-1', requestId: 'request-1', answer: 'once' },
    });
  });

  test('Given a running run as its locked read returns it, when it is read, then it is the organization and member the request is stored with', () => {
    expect(mapper.toRunOwner({ tenant_id: 'org-acme', member_id: 'member-dev' })).toStrictEqual({
      tenantId: 'org-acme',
      memberId: 'member-dev',
    });
  });
});
