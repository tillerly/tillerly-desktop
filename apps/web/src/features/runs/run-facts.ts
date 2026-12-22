import type { ReactNode } from 'react';
import { promptVersionPath } from '@/lib/pages/paths/prompts';
import { dateTime, dollar, duration, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import { RUN_PROMPT, RUN_STATUS, RUN_TRIGGER } from './labels';
import { SANDBOX_MODE } from './run-sandbox';
import { isActive } from './run-status';
import type { RunDetailView, RunView } from '@tillerly/contracts/runs/views/views.types';

// How the figures and lists of a session read, on its page and in the sessions table.

const LIST_SEPARATOR = ', ';

const none = (): string => i18n.t('ui:none');

// What a session's page and its sidebar say of it: its facts (`runFactsOf`, `ownerFactsOf`,
// `promptFactOf`), its row in the sidebar (`runRowLineOf`), what it works on (`subjectOf`), its
// tickets (`ticketsText`), a list (`listOf`).
export const listOf = (items: readonly string[]): string => items.join(LIST_SEPARATOR);

// The tickets a session claimed, or a dash.
export const ticketsText = (keys: readonly string[]): string =>
  keys.length === 0 ? none() : listOf(keys);

// What a session worked on: its project, else its plan.
export const subjectOf = ({
  projectName,
  planTitle,
}: Pick<RunView, 'projectName' | 'planTitle'>): string => projectName ?? planTitle ?? '';

// The harness and its version, as the Runner reported them; a dash for what it did not.
const harnessOf = ({
  harnessKey,
  harnessVersion,
}: Pick<RunDetailView, 'harnessKey' | 'harnessVersion'>) =>
  [harnessKey, harnessVersion].filter((part) => part !== null).join(' ') || none();

// The prompt a session ran, among its facts: its words, and where they lead — a version of its
// owner's Custom prompt, to that version of the prompt in their Library; the Default prompt, or a
// first-version Custom prompt, nowhere.
export interface PromptFact {
  text: string;
  to: string | null;
}

export const promptFactOf = ({
  prompt,
  actorType,
}: Pick<RunDetailView, 'prompt' | 'actorType'>): PromptFact => {
  if (prompt.kind === 'version') {
    return {
      text: i18n.t('runs:prompt.version', { name: prompt.name, number: prompt.number }),
      to: promptVersionPath(actorType, prompt.promptId, prompt.number),
    };
  }
  return { text: i18n.t(`runs:${RUN_PROMPT[prompt.kind]}`), to: null };
};

// How a session was queued, as its facts say it to the viewer: "Started by you" on their own session
// they started, by its owner's name on a colleague's, "Automatic" for the schedule's.
export const triggerOf = (run: Pick<RunView, 'trigger' | 'owner'>, mine: boolean): string => {
  const key = RUN_TRIGGER[run.trigger][mine ? 'true' : 'false'];
  return i18n.t(`runs:${key}`, { name: run.owner.name });
};

// The facts of a session, in the detail pane (06-run): how it was queued (triggerOf), its harness and
// model, the prompt it ran (promptFactOf, given as the page renders it: a link to a version) —, its
// sandbox (sandboxFactsOf), when it started and for how long, what it cost — so far, while it runs —,
// the tickets it claimed. Its owner, when a colleague's, is the page's to add.
export const runFactsOf = (
  run: RunDetailView,
  mine: boolean,
  prompt: ReactNode = promptFactOf(run).text,
): FactRow[] => {
  const first: FactRow[] = [
    { label: i18n.t('runs:fields.trigger'), value: triggerOf(run, mine) },
    { label: i18n.t('runs:fields.harness'), value: harnessOf(run), mono: true },
    { label: i18n.t('runs:fields.model'), value: run.model ?? none(), mono: true },
    { label: i18n.t('runs:fields.prompt'), value: prompt },
  ];
  return first.concat(sandboxFactsOf(run), laterFactsOf(run));
};

// Its sandbox's mode, a dash before its Runner's summary; none for an actor that runs no command (the
// triage, the publisher), which has no sandbox to speak of.
const sandboxFactsOf = (run: RunDetailView): FactRow[] => {
  if (!run.sandboxed) {
    return [];
  }
  return [
    {
      label: i18n.t('runs:fields.sandbox'),
      value: run.sandbox === null ? none() : i18n.t(`runs:${SANDBOX_MODE[run.sandbox.mode]}`),
    },
  ];
};

// When it started and for how long, what it cost, the tickets it claimed.
const laterFactsOf = (run: RunDetailView): FactRow[] => [
  {
    label: i18n.t('runs:fields.started'),
    value: run.startedAt === null ? none() : dateTime(run.startedAt),
  },
  { label: i18n.t('runs:fields.time'), value: duration(run.durationMs), mono: true },
  {
    label: i18n.t(isActive(run.status) ? 'runs:fields.costSoFar' : 'runs:fields.cost'),
    value: dollar(run.costUsd),
    mono: true,
  },
  { label: i18n.t('runs:fields.tickets'), value: ticketsText(run.ticketKeys), mono: true },
];

// A colleague's session names its owner first: only they stop it (D69); the viewer's own, none.
export const ownerFactsOf = (owner: RunView['owner'], mine: boolean): FactRow[] =>
  mine ? [] : [{ label: i18n.t('runs:fields.owner'), value: owner.name }];

// The line under a session's name in the sidebar: its status while it is active, else what it cost
// and when it ended.
export const runRowLineOf = (
  run: Pick<RunView, 'status' | 'costUsd' | 'finishedAt' | 'queuedAt'>,
): string =>
  isActive(run.status)
    ? i18n.t(`runs:${RUN_STATUS[run.status].label}`)
    : i18n.t('runs:list.ended', {
        cost: dollar(run.costUsd),
        at: relative(run.finishedAt ?? run.queuedAt),
      });
