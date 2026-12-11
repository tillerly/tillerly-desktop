import type { ActorType } from '../actors/actors.types';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { NewCommandSecret, NewPolicyRule, SessionPolicyGrants } from './policies.interface';
import type { PolicyRuleKind, PolicyRuleView, CommandSecretView } from './policies.types';

// A member's Policy (D153): their rules and command secrets, each written and removed by its member
// only — the `where` of every write names them.
export abstract class PolicyRepository {
  abstract rules(owner: OwnerRef): Promise<PolicyRuleView[]>;

  // How many rules of a kind the member has, and how many command secrets: what a new one is checked
  // against (POLICY_CAPACITY). The rules are counted in the transaction open in the call, if any.
  abstract ruleCount(owner: OwnerRef, kind: PolicyRuleKind): Promise<number>;

  abstract commandSecretCount(owner: OwnerRef): Promise<number>;

  abstract commandSecrets(owner: OwnerRef): Promise<CommandSecretView[]>;

  // The rule written; null when the member already has it (its partial unique index refused it).
  abstract addRule(owner: OwnerRef, rule: NewPolicyRule): Promise<PolicyRuleView | null>;

  // The rule written for its agents, or the member's rule of the same target given them too: what a
  // Permission request answered Always writes (D154). It joins the transaction open in the call.
  abstract grantRule(owner: OwnerRef, rule: NewPolicyRule): Promise<void>;

  // How many rules it removed: none when the id is no rule of the member's.
  abstract removeRule(owner: OwnerRef, id: string): Promise<number>;

  // The command secret written; null when the member already fills its variable.
  abstract addCommandSecret(
    owner: OwnerRef,
    secret: NewCommandSecret,
  ): Promise<CommandSecretView | null>;

  abstract removeCommandSecret(owner: OwnerRef, id: string): Promise<number>;

  // What the member's Policy gives one agent's sessions, read in two statements.
  abstract forAgent(owner: OwnerRef, agent: ActorType): Promise<SessionPolicyGrants>;
}
