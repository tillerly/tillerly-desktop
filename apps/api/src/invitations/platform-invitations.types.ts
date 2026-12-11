import type { z } from 'zod';
import type { platformInvitationBodySchema } from './platform-invitations.validators';

export type PlatformInvitationBody = z.infer<typeof platformInvitationBodySchema>;
