import type { LiveWorkView } from '@tillerly/contracts/deactivation/deactivation.types';
import { ACME_IDS, ACME_TICKETS, ROBIN_IN_ACME, SAM_IN_ACME } from '../world/world.constants';
import { SLOT_NAMES } from '../runs/runs.constants';
import type { MemberActivityFigures } from './people.interface';

// The dashboard a link of the fake opens — an invitation's, a password link's —, as the API names its
// own (AppConfig.dashboardUrl): the dashboard's Vite in development.
export const FAKE_DASHBOARD_URL = 'http://localhost:5173';

// The code the fake "sends" by email for a registration or a password reset: no mail leaves the
// fake, so every code is this one, for whoever develops against it and for its tests.
export const EXAMPLE_ONE_TIME_CODE = '424242';

// The role a view names for a member with none — a person's own tenant has no roles.
export const DEFAULT_ORGANIZATION_ROLE = 'member';

// The refusals of the people's routes (members.constants, members.errors): an organization's route in
// a person's own tenant, and a member the tenant has not.
export const NOT_AN_ORGANIZATION_MESSAGE =
  'This is an organization’s: your own tenant has no teams, members or invitations.';
export const MEMBER_NOT_FOUND = 'MEMBER_NOT_FOUND';

// What the example person's work in Acme is, as the dialog of Deactivate reads it: a Builder
// ticket, its plan and a session running — what keeps them from being deactivated.
const ROBIN_LIVE_WORK: LiveWorkView = {
  builderTickets: [
    {
      id: ACME_IDS.builderCheckout,
      key: ACME_TICKETS.checkout,
      summary: 'Let a shopper pay in three instalments',
    },
  ],
  plans: [{ id: ACME_IDS.checkoutPlan, title: 'Checkout in three instalments' }],
  sessions: [
    { id: ACME_IDS.resolverRunning, name: SLOT_NAMES.resolver, ticketKey: ACME_TICKETS.checkout },
  ],
  openTickets: 1,
  openHumanActions: 1,
};

// Nothing keeps a member: no live work.
export const NO_LIVE_WORK: LiveWorkView = {
  builderTickets: [],
  plans: [],
  sessions: [],
  openTickets: 0,
  openHumanActions: 0,
};

// The live work of each member of the example who has some, by member id.
export const LIVE_WORK: ReadonlyMap<string, LiveWorkView> = new Map([
  [ROBIN_IN_ACME.id, ROBIN_LIVE_WORK],
]);

// What each member of Acme is doing, by member id; a member not listed is doing nothing.
export const MEMBER_ACTIVITY: ReadonlyMap<string, MemberActivityFigures> = new Map([
  [ROBIN_IN_ACME.id, { enabledProjects: 2, activeBuilderTickets: 1, costLast7DaysUsd: 4.82 }],
  [SAM_IN_ACME.id, { enabledProjects: 1, activeBuilderTickets: 0, costLast7DaysUsd: 0.64 }],
]);

export const NO_ACTIVITY: MemberActivityFigures = {
  enabledProjects: 0,
  activeBuilderTickets: 0,
  costLast7DaysUsd: 0,
};
