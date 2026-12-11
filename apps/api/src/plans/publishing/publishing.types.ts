import type { z } from 'zod';
import type { publishItemSchema, publishPlanBodySchema } from './publishing.validators';

export type PublishItem = z.infer<typeof publishItemSchema>;

// A draft of a plan, as the publisher records it: everything but the epic.
export type DraftItem = Exclude<PublishItem, 'epic'>;

export type PublishPlanBody = z.infer<typeof publishPlanBodySchema>;
