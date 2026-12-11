import { z } from 'zod';
import {
  DEFAULT_PRIORITY,
  DRAFT_BODY_MAX_CHARS,
  IMPACTED_SERVICE_MAX_CHARS,
  STORY_POINTS,
  TICKET_TITLE_MAX_CHARS,
  TITLE_MIN_CHARS,
} from '../plans.constants';
import { planTicketTypeSchema, planTitleSchema, prioritySchema } from '../plans.validators';

const storyPointsSchema = z
  .number()
  .int()
  .refine(
    (points) => (STORY_POINTS as readonly number[]).includes(points),
    `story points are Fibonacci: ${STORY_POINTS.slice(0, -1).join(', ')} or ${STORY_POINTS.at(-1)}`,
  );

// A ticket draft as the dashboard edits it. The planner names the repository instead of its id
// (saveTicketDraftShape, built from this one).
export const ticketDraftBodySchema = z.object({
  projectId: z.string(),
  type: planTicketTypeSchema,
  title: z.string().trim().min(TITLE_MIN_CHARS).max(TICKET_TITLE_MAX_CHARS),
  impactedService: z.string().trim().min(1).max(IMPACTED_SERVICE_MAX_CHARS),
  storyPoints: storyPointsSchema,
  priority: prioritySchema.default(DEFAULT_PRIORITY),
  description: z.string().trim().min(1).max(DRAFT_BODY_MAX_CHARS),
  blockedBy: z.array(z.string()).default([]),
  position: z.number().int().min(1).optional(),
});

const adrTagSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'tags are lowercase and hyphen-separated');

export const adrDraftBodySchema = z.object({
  title: planTitleSchema,
  tags: z.array(adrTagSchema).min(2, 'an ADR has 2 to 5 tags').max(5, 'an ADR has 2 to 5 tags'),
  body: z.string().trim().min(1).max(DRAFT_BODY_MAX_CHARS),
});

export const domainTermBodySchema = z.object({
  term: z.string().trim().min(1).max(100),
  definition: z.string().trim().min(1).max(5_000),
});
