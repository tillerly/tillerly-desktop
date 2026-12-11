import type { z } from 'zod';
import type {
  commandSecretSchema,
  memberGrantsSchema,
  permissionAnsweredSchema,
  permissionAnswerSchema,
  permissionAskedSchema,
  permissionKindSchema,
  policyDestinationSchema,
  programKindSchema,
} from './policies.validators';

export type PolicyDestination = z.infer<typeof policyDestinationSchema>;

export type CommandSecret = z.infer<typeof commandSecretSchema>;

export type MemberGrants = z.infer<typeof memberGrantsSchema>;

// The kinds of the programs that never run outside the sandbox (NEVER_OUTSIDE_THE_SANDBOX_BY_KIND).
export type ProgramKind = z.infer<typeof programKindSchema>;

export type PermissionKind = z.infer<typeof permissionKindSchema>;

export type PermissionAnswer = z.infer<typeof permissionAnswerSchema>;

export type PermissionAsked = z.infer<typeof permissionAskedSchema>;

export type PermissionAnswered = z.infer<typeof permissionAnsweredSchema>;
