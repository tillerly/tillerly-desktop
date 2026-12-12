import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PermissionRequestStatus,
  PermissionRequestView,
} from '@tillerly/contracts/permission-requests/permission-requests.types';
import type {
  PermissionAnswer,
  PermissionKind,
} from '@tillerly/runner/protocol/policies/policies.types';
import type { ParseKeys } from 'i18next';
import { list, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';

type Key = ParseKeys<'permissionRequests'>;

const NONE: readonly PermissionRequestView[] = [];

// The Permission requests as the dashboard shows them (D154): what waits, what the dialog shows
// once Later put some aside, what each kind asks and the answers it offers, the toast an answer
// leaves, and a request's state on its session's page.
//
// What waits, as the dialog and the sidebar read it: nothing until the first read answers, and
// nothing while it fails — an overlay has no place for a loading or an error state, and the poll
// tries again in a few seconds.
export const waitingOf = (
  data: readonly PermissionRequestView[] | undefined,
): readonly PermissionRequestView[] => data ?? NONE;

// The requests the dialog shows (D154): those waiting that Later has not put aside, oldest
// first. One answered elsewhere leaves the list, and the next takes its place.
export const shownOf = (
  waiting: readonly PermissionRequestView[],
  putAside: ReadonlySet<string>,
): readonly PermissionRequestView[] => waiting.filter((request) => !putAside.has(request.id));

// Later puts aside every request shown: the dialog opens again by itself only for a request it has
// not shown yet.
export const putAsideWith = (
  putAside: ReadonlySet<string>,
  ids: readonly string[],
): ReadonlySet<string> => new Set(Array.from(putAside).concat(ids));

// What a request asks, by its kind: the line before its target, the warning outside the sandbox
// (D153), whether its machine confirms it after an allow, and what Always writes.
interface Asks {
  lead: Key;
  warning: Key | null;
  machine: Key | null;
  always: Key;
}

export const ASKS: Readonly<Record<PermissionKind, Asks>> = {
  command: {
    lead: 'asks.command',
    warning: 'asks.commandWarning',
    machine: 'asks.machine',
    always: 'always.command',
  },
  tool: { lead: 'asks.tool', warning: null, machine: null, always: 'always.tool' },
  destination: {
    lead: 'asks.destination',
    warning: null,
    machine: null,
    always: 'always.destination',
  },
};

export const AGENT: Readonly<Record<ActorType, Key>> = {
  triage: 'agents.triage',
  resolver: 'agents.resolver',
  planner: 'agents.planner',
  publisher: 'agents.publisher',
};

// "Resolver 2 · ACME-412 · asked 3 minutes ago": the session that asks, at the moment given.
export const sessionLineOf = (request: PermissionRequestView, now: number): string => {
  const when = relative(request.askedAt, now);
  if (request.ticketKeys.length === 0) {
    return i18n.t('permissionRequests:dialog.session', { slot: request.slotName, when });
  }
  return i18n.t('permissionRequests:dialog.sessionWithTickets', {
    slot: request.slotName,
    tickets: list(request.ticketKeys),
    when,
  });
};

// The answers that allow, in the order the dialog offers them; Always only where the API offers it
// — absent otherwise, as it never applies to this request (patterns, "Disabled or absent").
const ALLOWING: readonly PermissionAnswer[] = ['once', 'session', 'always'];
const ALLOWING_BUT_ALWAYS: readonly PermissionAnswer[] = ['once', 'session'];

export const allowingOf = (request: PermissionRequestView): readonly PermissionAnswer[] =>
  request.alwaysOffered ? ALLOWING : ALLOWING_BUT_ALWAYS;

export const ANSWER_LABEL: Readonly<Record<PermissionAnswer, Key>> = {
  once: 'answers.once',
  session: 'answers.session',
  always: 'answers.always',
  deny: 'answers.deny',
};

const ANSWERED: Readonly<Record<PermissionAnswer, Key>> = {
  once: 'answered.once',
  session: 'answered.session',
  always: 'answered.always',
  deny: 'answered.deny',
};

const ALLOWS: Readonly<Record<PermissionAnswer, boolean>> = {
  once: true,
  session: true,
  always: true,
  deny: false,
};

export interface AnsweredToast {
  title: string;
  description: string | undefined;
}

// The toast after an answer: what it did, and for a command allowed, that the machine asks next.
export const answeredToastOf = (kind: PermissionKind, answer: PermissionAnswer): AnsweredToast => {
  const machine = ASKS[kind].machine !== null && ALLOWS[answer];
  return {
    title: i18n.t(`permissionRequests:${ANSWERED[answer]}` as const),
    description: machine ? i18n.t('permissionRequests:answered.confirmOnMachine') : undefined,
  };
};

export const KIND_LABEL: Readonly<Record<PermissionKind, Key>> = {
  command: 'run.kinds.command',
  tool: 'run.kinds.tool',
  destination: 'run.kinds.destination',
};

// A request's state on its session's page: unanswered by its status, answered by its answer.
const BY_STATUS: Readonly<Record<PermissionRequestStatus, ToneLabel<'permissionRequests'>>> = {
  pending: { tone: 'needs-you', label: 'run.states.pending' },
  allowed: { tone: 'ok', label: 'run.states.once' },
  denied: { tone: 'neutral', label: 'run.states.denied' },
  closed: { tone: 'neutral', label: 'run.states.closed' },
};

const BY_ANSWER: Readonly<Record<PermissionAnswer, ToneLabel<'permissionRequests'>>> = {
  once: { tone: 'ok', label: 'run.states.once' },
  session: { tone: 'ok', label: 'run.states.session' },
  always: { tone: 'ok', label: 'run.states.always' },
  deny: { tone: 'neutral', label: 'run.states.denied' },
};

export const requestStateOf = (request: PermissionRequestView): ToneLabel<'permissionRequests'> =>
  request.answer === null ? BY_STATUS[request.status] : BY_ANSWER[request.answer];

// Whether a request on its session's page is answered from it: only while it waits.
export const ANSWERABLE: Readonly<Record<PermissionRequestStatus, boolean>> = {
  pending: true,
  allowed: false,
  denied: false,
  closed: false,
};

// "Asked 3 minutes ago".
export const askedLineOf = (request: PermissionRequestView, now: number): string =>
  i18n.t('permissionRequests:run.asked', { when: relative(request.askedAt, now) });
