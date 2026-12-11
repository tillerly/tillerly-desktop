import type { z } from 'zod';
import type {
  adrDraftBodySchema,
  domainTermBodySchema,
  ticketDraftBodySchema,
} from './drafts.validators';

export type TicketDraftBody = z.infer<typeof ticketDraftBodySchema>;

export type AdrDraftBody = z.infer<typeof adrDraftBodySchema>;

export type DomainTermBody = z.infer<typeof domainTermBodySchema>;
