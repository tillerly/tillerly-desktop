import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { PolicyRefusalView } from '@tillerly/contracts/policies/policies.types';
import { relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import { emptyRuleOf, withField, type RuleFormValues } from './form';

// What an agent's recent sessions were refused that a rule can allow (D155), as the page says it,
// and the rule its Allow opens, filled.
//
// What was refused: a connector's tool, or a host and its port.
export const refusalTargetOf = (refusal: PolicyRefusalView): string => {
  switch (refusal.kind) {
    case 'tool':
      return i18n.t('policies:targets.tool', {
        connector: refusal.connector.name,
        tool: refusal.tool,
      });
    case 'destination':
      return i18n.t('policies:targets.destination', { host: refusal.host, port: refusal.port });
    default: {
      const unknownKind: never = refusal;
      return unknownKind;
    }
  }
};

// How often, and when last: "2 sessions · 3 h ago".
export const refusalFactsOf = (refusal: PolicyRefusalView, now = Date.now()): string =>
  i18n.t('policies:recent.facts', { count: refusal.runs, when: relative(refusal.lastAt, now) });

// The rule's dialog an Allow opens: its fields filled with what was refused, for the tab's agent.
export const refusalSeedOf = (refusal: PolicyRefusalView, agent: ActorType): RuleFormValues => {
  switch (refusal.kind) {
    case 'tool':
      return withField(
        withField(emptyRuleOf([agent]), 'connectorId', refusal.connector.id),
        'tool',
        refusal.tool,
      );
    case 'destination':
      return withField(
        withField(emptyRuleOf([agent]), 'host', refusal.host),
        'port',
        String(refusal.port),
      );
    default: {
      const unknownKind: never = refusal;
      return unknownKind;
    }
  }
};

// A refusal's key among the tab's: its kind and its target.
export const refusalKeyOf = (refusal: PolicyRefusalView): string =>
  `${refusal.kind}:${refusalTargetOf(refusal)}`;
