import { z } from 'zod';
import { actorTypeSchema } from '@tillerly/contracts/actors/actors.validators';
import { ACME_IDS, EXAMPLE_PERSON } from '../world/world.constants';
import { CONTROL_JOB_PROMPT } from './control.constants';

// POST /_control/desktop-minimum: the minimum version of Tillerly Desktop the fake supports from
// now on, or none — none at its start and after a reset.
export const controlDesktopMinimumBodySchema = z.object({ minimum: z.string().min(1).nullable() });

// POST /_control/jobs (D172): a session started as the dashboard would start one — whose (the example
// person by default), in their organization, which actor, on what —, its job sent to their Runner when
// it is connected.
export const controlJobBodySchema = z.object({
  email: z.string().default(EXAMPLE_PERSON.email),
  actorType: actorTypeSchema.default('triage'),
  projectId: z.string().nullable().default(ACME_IDS.storefront),
  planId: z.string().nullable().default(null),
  ticketKey: z.string().nullable().default(null),
  prompt: z.string().default(CONTROL_JOB_PROMPT),
  // The harness its job names, the example's by default: a test of a real Runner names the one it
  // runs (the Runner's script harness).
  harnessKey: z.string().min(1).optional(),
});
