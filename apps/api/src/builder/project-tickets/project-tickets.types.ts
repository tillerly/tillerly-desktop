import type { z } from 'zod';
import type {
  projectTicketsQuerySchema,
  unconfiguredReasonSchema,
  projectTicketsViewSchema,
  projectTicketViewSchema,
  siteAccountSchema,
  unconfiguredProjectSchema,
  ticketSiteSchema,
  ticketSiteViewSchema,
  projectTicketRepositorySchema,
  ticketSourceQuerySchema,
} from './project-tickets.validators';

export type ProjectTicketsQuery = z.infer<typeof projectTicketsQuerySchema>;

// 'noTickets' | 'noSite' | 'noTicketsKey' | 'badTicketsKey' | 'notRead' | 'readsNoTicket'
export type UnconfiguredReason = z.infer<typeof unconfiguredReasonSchema>;

export type ProjectTicketsView = z.infer<typeof projectTicketsViewSchema>;

export type ProjectTicketView = z.infer<typeof projectTicketViewSchema>;

export type SiteAccount = z.infer<typeof siteAccountSchema>;

export type UnconfiguredProject = z.infer<typeof unconfiguredProjectSchema>;

export type TicketSite = z.infer<typeof ticketSiteSchema>;

export type TicketSiteView = z.infer<typeof ticketSiteViewSchema>;

export type ProjectTicketRepository = z.infer<typeof projectTicketRepositorySchema>;

export type TicketSourceQuery = z.infer<typeof ticketSourceQuerySchema>;
