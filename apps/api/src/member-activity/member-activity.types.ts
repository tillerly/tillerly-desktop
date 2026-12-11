import type { z } from 'zod';
import type { memberActivityViewSchema } from './member-activity.validators';

export type MemberActivityView = z.infer<typeof memberActivityViewSchema>;
