import type { z } from 'zod';
import type {
  followUpKindSchema,
  ticketPatchSchema,
  ticketsQuerySchema,
  ticketStatusSchema,
  userTicketPatchBodySchema,
  ticketViewSchema,
  resumeResultSchema,
} from './work.validators';

export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export type TicketPatch = z.infer<typeof ticketPatchSchema>;

export type UserTicketPatchBody = z.infer<typeof userTicketPatchBodySchema>;

export type TicketsQuery = z.infer<typeof ticketsQuerySchema>;

// What a follow-up session of a ticket is, and so what Resume starts (followUpKindSchema).
export type FollowUpKind = z.infer<typeof followUpKindSchema>;

export type TicketView = z.infer<typeof ticketViewSchema>;

export type ResumeResult = z.infer<typeof resumeResultSchema>;
