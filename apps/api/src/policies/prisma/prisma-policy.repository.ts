import { Injectable } from '@nestjs/common';
import type { ActorType } from '../../actors/actors.types';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { NewCommandSecret, NewPolicyRule, SessionPolicyGrants } from '../policies.interface';
import type { PolicyRuleKind, PolicyRuleView, CommandSecretView } from '../policies.types';
import { commandSecretSelect, PolicyMapper, policyRuleSelect } from '../policy.mapper';
import { PolicyRepository } from '../policy.repository';
import { POLICY_RULE_KEY_OF_KIND } from '../policies.constants';

// The Prisma implementation of `PolicyRepository`, over `policy_rules` and `command_secrets`: a
// member's rules and command secrets read, counted, added and removed; a rule granted for another
// module in its open transaction (`grantRule`, D154); and the rules one agent's sessions read
// (`forAgent`).
@Injectable()
export class PrismaPolicyRepository extends PolicyRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PolicyMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async rules({ memberId }: OwnerRef): Promise<PolicyRuleView[]> {
    const rows = await this.prisma.policyRule.findMany({
      where: { memberId },
      select: policyRuleSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.mapper.toRuleView(row));
  }

  ruleCount({ memberId }: OwnerRef, kind: PolicyRuleKind): Promise<number> {
    return this.transactions.client().policyRule.count({ where: { memberId, kind } });
  }

  commandSecretCount({ memberId }: OwnerRef): Promise<number> {
    return this.prisma.commandSecret.count({ where: { memberId } });
  }

  async commandSecrets({ memberId }: OwnerRef): Promise<CommandSecretView[]> {
    const rows = await this.prisma.commandSecret.findMany({
      where: { memberId },
      select: commandSecretSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.mapper.toCommandSecretView(row));
  }

  // The rule's uniqueness is its partial indexes' (policy_rules_member_target_key,
  // policy_rules_member_tool_key): a second one of the same target is refused there. A tool's connector
  // is the member's by the composite foreign key.
  addRule(owner: OwnerRef, rule: NewPolicyRule): Promise<PolicyRuleView | null> {
    return this.prisma.policyRule
      .create({ data: this.mapper.toRuleData(owner, rule), select: policyRuleSelect })
      .then((row): PolicyRuleView | null => this.mapper.toRuleView(row))
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  // Two statements, each a no-op when the other did the work, so that neither reads before it
  // writes: the rule inserted unless one of its target exists, then each agent added to the one that
  // exists when it lacks it. The insert is a part of the open transaction, behind a savepoint
  // (PrismaTransactions.run): the collision of the one index its kind may meet
  // (POLICY_RULE_KEY_OF_KIND) is passed over, its writes undone and the transaction going on; any
  // other refusal is thrown. Never createMany's skipDuplicates, a bare ON CONFLICT DO NOTHING that
  // would skip any index's collision, silently (NO_SKIP_DUPLICATES).
  async grantRule(owner: OwnerRef, rule: NewPolicyRule): Promise<void> {
    await this.transactions
      .run(() =>
        this.transactions
          .client()
          .policyRule.create({ data: this.mapper.toRuleData(owner, rule), select: { id: true } }),
      )
      .catch((error: unknown) =>
        this.errors.isUniqueViolationOf(error, POLICY_RULE_KEY_OF_KIND[rule.kind])
          ? null
          : Promise.reject(error),
      );
    const db = this.transactions.client();
    for (const agent of rule.agents) {
      await db.policyRule.updateMany({
        where: {
          memberId: owner.memberId,
          kind: rule.kind,
          target: rule.target,
          connectorId: rule.connectorId,
          NOT: { agents: { has: agent } },
        },
        data: { agents: { push: agent } },
      });
    }
  }

  async removeRule({ memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.policyRule.deleteMany({ where: { id, memberId } });
    return count;
  }

  addCommandSecret(
    { tenantId, memberId }: OwnerRef,
    secret: NewCommandSecret,
  ): Promise<CommandSecretView | null> {
    return this.prisma.commandSecret
      .create({
        data: {
          tenantId,
          memberId,
          variable: secret.variable,
          command: secret.command,
          agents: Array.from(secret.agents),
        },
        select: commandSecretSelect,
      })
      .then((row): CommandSecretView | null => this.mapper.toCommandSecretView(row))
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  async removeCommandSecret({ memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.commandSecret.deleteMany({ where: { id, memberId } });
    return count;
  }

  async forAgent({ memberId }: OwnerRef, agent: ActorType): Promise<SessionPolicyGrants> {
    const [rules, secrets] = await Promise.all([
      this.prisma.policyRule.findMany({
        where: { memberId, agents: { has: agent } },
        select: policyRuleSelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.commandSecret.findMany({
        where: { memberId, agents: { has: agent } },
        select: commandSecretSelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return this.mapper.toSessionGrants(rules, secrets);
  }
}
