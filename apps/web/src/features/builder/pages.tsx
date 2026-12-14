import { WorkflowIcon } from 'lucide-react';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema, ticketKeyRouteSchema } from '@/lib/pages/route-params';
import { BuilderPage } from './BuilderPage';
import { BuilderStartPage } from './BuilderStartPage';
import { BuilderTicketPage } from './BuilderTicketPage';
import {
  BUILDER_PATH,
  BUILDER_START_PATH,
  BUILDER_START_TICKET_ROUTE,
  BUILDER_TICKET_ROUTE,
} from '@/lib/pages/paths/builder';

// The pages of the Builder: /builder, which opens on the first ticket that needs the member, Start
// Workflow with or without a ticket chosen (D138), and a Builder ticket's page.
//
// The Builder, in the sidebar: it opens on the first ticket that needs the member.
export const BUILDER_PAGE = pageOf(
  {
    path: BUILDER_PATH,
    place: 'frame',
    nav: { label: 'nav.builder', icon: WorkflowIcon, badge: null },
  },
  () => <BuilderPage />,
);

// The tickets of the projects, to start one (D138): none chosen, or the one of the URL.
export const BUILDER_START_PAGE = pageOf({ path: BUILDER_START_PATH, place: 'frame' }, () => (
  <BuilderStartPage ticketKey={null} />
));

export const BUILDER_START_TICKET_PAGE = parsedPageOf(
  { path: BUILDER_START_TICKET_ROUTE, place: 'frame' },
  ticketKeyRouteSchema,
  ({ key }) => <BuilderStartPage ticketKey={key} />,
);

// A Builder ticket, in the URL.
export const BUILDER_TICKET_PAGE = parsedPageOf(
  { path: BUILDER_TICKET_ROUTE, place: 'frame' },
  idRouteSchema,
  ({ id }) => <BuilderTicketPage id={id} />,
);
