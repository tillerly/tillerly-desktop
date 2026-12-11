import type { z } from 'zod';
import type {
  ticketTrackerSchema,
  trackerStatusCategorySchema,
  trackerSprintStateSchema,
  trackerEpicSchema,
  trackerSiteFailureSchema,
  trackerTicketSchema,
  trackerSprintSchema,
  trackerAccountSchema,
  ticketUrlTemplateSchema,
} from './trackers.validators';

// The tracker a project's tickets live in.
export type TrackerKind = z.infer<typeof ticketTrackerSchema>;

export type TrackerStatusCategory = z.infer<typeof trackerStatusCategorySchema>;

export type TrackerSprintState = z.infer<typeof trackerSprintStateSchema>;

export type TrackerEpic = z.infer<typeof trackerEpicSchema>;

export type TrackerSiteFailure = z.infer<typeof trackerSiteFailureSchema>;

export type TrackerTicket = z.infer<typeof trackerTicketSchema>;

export type TrackerSprint = z.infer<typeof trackerSprintSchema>;

export type TrackerAccount = z.infer<typeof trackerAccountSchema>;

export type TicketUrlTemplate = z.infer<typeof ticketUrlTemplateSchema>;
