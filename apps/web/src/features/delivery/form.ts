import type { UserTicketPatchBody } from '@tillerly/contracts/work/work.types';
import {
  userTicketPatchBodySchema,
  writtenTicketStatusSchema,
} from '@tillerly/contracts/work/work.validators';

// A correction of a ticket's status from Work's row menu: the statuses its select offers, and the
// body it sends, read by the contract's schema.
//
// The statuses the status select offers: those the contract lets the human write, in its order.
// Cancelled is not one: only the Builder cancels a ticket, with its sessions and its plan.
export const TICKET_STATUS_OPTIONS = writtenTicketStatusSchema.options;

// What a correction of a ticket's status sends: that one field, read as the API reads it. The
// select offers only the contract's statuses, so a value the schema refuses is a bug of the page,
// and it throws.
export const statusCorrectionOf = (value: string): UserTicketPatchBody =>
  userTicketPatchBodySchema.parse({ status: value });
