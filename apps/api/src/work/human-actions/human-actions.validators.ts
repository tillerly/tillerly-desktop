import { z } from 'zod';
import { booleanFlagSchema, pageQuerySchema, pageSchemaOf } from '../../common/common.validators';
import { projectActorTypeSchema, actorTypeSchema } from '../../actors/actors.validators';
import { slotQuerySchema } from '@tillerly/runner/protocol/actors/actors.validators';
import { sessionStopViewSchema } from '../stops/stops.validators';

export const humanActionsQuerySchema = z
  .object({
    done: booleanFlagSchema.optional(),
    projectId: z.string().optional(),
    actorType: projectActorTypeSchema.optional(),
    slot: slotQuerySchema.optional(),
  })
  .extend(pageQuerySchema.shape);

export const humanActionViewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  codeHostRepo: z.string().nullable(),
  actorType: actorTypeSchema.nullable(),
  slot: z.number().nullable(),
  ticketKey: z.string().nullable(),
  pullRequestId: z.number().nullable(),
  // Its page on the code host; null without a pull request, or a repository the code host knows.
  pullRequestUrl: z.string().nullable(),
  runId: z.string().nullable(),
  message: z.string(),
  done: z.boolean(),
  doneAt: z.string().nullable(),
  createdAt: z.string(),
  // Why the resolver's session that added it stopped or failed (D159); null for any other item.
  stop: sessionStopViewSchema.nullable(),
});

// The page GET /api/human-actions answers, newest first, a page at a time.
export const humanActionViewPageSchema = pageSchemaOf(humanActionViewSchema);
