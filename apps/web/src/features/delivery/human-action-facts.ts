import type { ParseKeys } from 'i18next';
import { relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// The facts of a human action on Work's detail pane: its project, its ticket and its pull
// request when it names them, each linked where it lives, and when it was added.

export interface HumanActionFact {
  label: ParseKeys<'delivery'>;
  value: string;
  // Where the value lives outside the dashboard; none: the value as text.
  href: string | null;
  mono: boolean;
}

const projectFact = (action: HumanActionView): HumanActionFact[] => [
  { label: 'facts.project', value: action.projectName, href: null, mono: false },
];

const ticketFact = (action: HumanActionView, ticketUrl: string | null): HumanActionFact[] =>
  action.ticketKey === null
    ? []
    : [{ label: 'facts.ticket', value: action.ticketKey, href: ticketUrl, mono: true }];

const pullRequestFact = (action: HumanActionView): HumanActionFact[] =>
  action.pullRequestId === null
    ? []
    : [
        {
          label: 'facts.pullRequest',
          value: i18n.t('delivery:pullRequest', { id: action.pullRequestId }),
          href: action.pullRequestUrl,
          mono: true,
        },
      ];

const addedFact = (action: HumanActionView): HumanActionFact[] => [
  { label: 'facts.added', value: relative(action.createdAt), href: null, mono: false },
];

export const humanActionFactsOf = (
  action: HumanActionView,
  ticketUrl: string | null,
): HumanActionFact[] =>
  projectFact(action)
    .concat(ticketFact(action, ticketUrl))
    .concat(pullRequestFact(action))
    .concat(addedFact(action));
