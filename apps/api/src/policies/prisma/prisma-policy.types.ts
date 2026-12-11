import type { Prisma } from '../../generated/prisma/client';
import type { commandSecretSelect, policyRuleSelect } from '../policy.mapper';

export type PolicyRuleRow = Prisma.PolicyRuleGetPayload<{ select: typeof policyRuleSelect }>;

export type CommandSecretRow = Prisma.CommandSecretGetPayload<{
  select: typeof commandSecretSelect;
}>;
