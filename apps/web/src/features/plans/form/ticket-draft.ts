import {
  DEFAULT_PRIORITY,
  PRIORITIES,
  TICKET_TYPES,
} from '@tillerly/contracts/plans/plans.constants';
import type {
  PlanTicketType,
  Priority,
  PlanDetailView,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';
import type { TicketDraftBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { ticketDraftBodySchema } from '@tillerly/contracts/plans/drafts/drafts.validators';
import { boundsOf, lengthOf } from '@tillerly/ui/lib/form/bounds';
import { optionOf, parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import { fieldsWhen } from '@/lib/optional';

// A ticket draft (POST /plans/:id/tickets, PATCH …/tickets/:ticketId). The form holds only what the
// member changed; a published ticket keeps its repository and type.
export interface TicketFormValues {
  projectId: string;
  type: PlanTicketType;
  title: string;
  impactedService: string;
  // The select's value.
  storyPoints: string;
  priority: Priority;
  description: string;
  blockedBy: string[];
  // T<N>; empty is last.
  position: string;
}

export type TicketEdits = Partial<TicketFormValues>;

export const NO_TICKET_EDITS: TicketEdits = {};

// A new ticket starts as a task of 3 points, in the plan's first repository, with the default
// priority and the sections of a description.
const NEW_TICKET_TYPE: PlanTicketType = 'task';
const NEW_TICKET_POINTS = 3;

const newTicketForm = ({
  repositories,
}: Pick<PlanDetailView, 'repositories'>): TicketFormValues => ({
  projectId: repositories[0]?.id ?? '',
  type: NEW_TICKET_TYPE,
  title: '',
  impactedService: '',
  storyPoints: String(NEW_TICKET_POINTS),
  priority: DEFAULT_PRIORITY,
  description: i18n.t('plans:ticketForm.descriptionTemplate'),
  blockedBy: [],
  position: '',
});

const existingTicketForm = (ticket: PlanTicketView): TicketFormValues => ({
  projectId: ticket.projectId,
  type: ticket.type,
  title: ticket.title,
  impactedService: ticket.impactedService,
  storyPoints: String(ticket.storyPoints),
  priority: ticket.priority,
  description: ticket.description,
  blockedBy: ticket.blockedBy,
  position: String(ticket.position),
});

export const ticketFormOf = (
  plan: Pick<PlanDetailView, 'repositories'>,
  ticket: PlanTicketView | undefined,
): TicketFormValues => (ticket === undefined ? newTicketForm(plan) : existingTicketForm(ticket));

export const withTicketEdits = (
  plan: Pick<PlanDetailView, 'repositories'>,
  ticket: PlanTicketView | undefined,
  edits: TicketEdits,
): TicketFormValues => ({
  ...ticketFormOf(plan, ticket),
  ...edits,
});

// The whole draft (the PATCH replaces it: a missing blockedBy would drop every blocker). An empty
// order sends no position: the ticket goes last.
export const ticketBody = (values: TicketFormValues): TicketDraftBody => ({
  projectId: values.projectId,
  type: values.type,
  title: values.title,
  impactedService: values.impactedService,
  storyPoints: Number(values.storyPoints),
  priority: values.priority,
  description: values.description,
  blockedBy: values.blockedBy,
  ...fieldsWhen(values.position !== '', { position: Number(values.position) }),
});

export const parseTicketForm = (values: TicketFormValues): FormResult<TicketDraftBody> =>
  parseWith(ticketDraftBodySchema, ticketBody(values));

// The selects offer the contract's values only: a value they do not offer keeps the current one.
export const ticketTypeOf = (value: string, current: PlanTicketType): PlanTicketType =>
  optionOf(TICKET_TYPES, value, current);

export const priorityOf = (value: string, current: Priority): Priority =>
  optionOf(PRIORITIES, value, current);

// The first T<N>, as the schema states it: the input's hint.
export const FIRST_POSITION = boundsOf(ticketDraftBodySchema.shape.position.unwrap()).min;

export const TICKET_ISSUES = {
  title: { key: 'plans:invalid.title', values: lengthOf(ticketDraftBodySchema.shape.title) },
  impactedService: {
    key: 'plans:invalid.impactedService',
    values: lengthOf(ticketDraftBodySchema.shape.impactedService),
  },
  description: {
    key: 'plans:invalid.description',
    values: lengthOf(ticketDraftBodySchema.shape.description),
  },
  position: { key: 'plans:invalid.position', values: { min: FIRST_POSITION } },
} satisfies FieldIssues;
