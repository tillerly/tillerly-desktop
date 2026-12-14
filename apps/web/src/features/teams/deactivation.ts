import { builderTicketPath } from '@/lib/pages/paths/builder';
import { planPath } from '@/lib/pages/paths/plans';
import { runPath } from '@/lib/pages/paths/runs';
import { i18n } from '@/lib/i18n/i18n';
import type { TeamsKey } from './labels';
import type {
  DeactivationView,
  LiveWorkView,
} from '@tillerly/contracts/deactivation/deactivation.types';

// What the dialog of Deactivate shows: what keeps the member (the API says whether it does), or what
// happens.
export type DeactivationState = 'blocked' | 'clear';

export const deactivationStateOf = ({
  blocked,
}: Pick<DeactivationView, 'blocked'>): DeactivationState => (blocked ? 'blocked' : 'clear');

// One kind of live work in the list: its count's words, and the links an admin can follow — the
// Builder tickets, the plans and the sessions; the resolvers' tickets and the items are the member's
// own pages, counted only.
export interface LiveWorkGroup {
  kind: keyof LiveWorkView;
  label: Extract<TeamsKey, `deactivation.${keyof LiveWorkView}`>;
  count: number;
  links: { id: string; label: string; to: string }[];
}

// One row per kind, in the order the dialog lists them: a kind added to the view does not compile
// until it is said here.
const GROUPS: Record<keyof LiveWorkView, (work: LiveWorkView) => LiveWorkGroup> = {
  builderTickets: ({ builderTickets }) => ({
    kind: 'builderTickets',
    label: 'deactivation.builderTickets',
    count: builderTickets.length,
    links: builderTickets.map(({ id, key }) => ({ id, label: key, to: builderTicketPath(id) })),
  }),
  plans: ({ plans }) => ({
    kind: 'plans',
    label: 'deactivation.plans',
    count: plans.length,
    links: plans.map(({ id, title }) => ({ id, label: title, to: planPath(id) })),
  }),
  sessions: ({ sessions }) => ({
    kind: 'sessions',
    label: 'deactivation.sessions',
    count: sessions.length,
    links: sessions.map(({ id, name, ticketKey }) => ({
      id,
      label: ticketKey ? i18n.t('teams:deactivation.sessionOn', { name, key: ticketKey }) : name,
      to: runPath(id),
    })),
  }),
  openTickets: ({ openTickets }) => ({
    kind: 'openTickets',
    label: 'deactivation.openTickets',
    count: openTickets,
    links: [],
  }),
  openHumanActions: ({ openHumanActions }) => ({
    kind: 'openHumanActions',
    label: 'deactivation.openHumanActions',
    count: openHumanActions,
    links: [],
  }),
};

// The kinds of live work the member has, in this order; a kind with none is left out.
export const liveWorkGroupsOf = (work: LiveWorkView): LiveWorkGroup[] =>
  Object.values(GROUPS)
    .map((group) => group(work))
    .filter((group) => group.count > 0);
