import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PolicyRefusalKind,
  PolicyRefusalView,
  PolicyView,
} from '@tillerly/contracts/policies/policies.types';
import type { ReactNode } from 'react';
import { POLICY_REFUSALS_WINDOW_DAYS } from '@tillerly/contracts/policies/policies.constants';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { runPath } from '@/lib/pages/paths/runs';
import { Async } from '@tillerly/ui/organisms/Async';
import { alsoForOf } from '../agent-tabs';
import { toolPickOf, type RuleFormValues } from '../form';
import { useRefusals } from '../queries';
import { refusalFactsOf, refusalKeyOf, refusalSeedOf, refusalTargetOf } from '../refusals';
import { FOR_EVERY_AGENT } from '../sections';
import { AddRuleDialog } from './AddRuleDialog';
import { AllowToolDialog } from './AllowToolDialog';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface RefusedProps {
  view: PolicyView;
  agent: ActorType;
  connectors: readonly ConnectorView[];
}

type AllowProps = RefusedProps & { seed: RuleFormValues; label: string };

// What a refused line's Allow opens, by what was refused: the tool picker with its tool ticked, or a
// host's rule filled.
const ALLOW: Record<PolicyRefusalKind, (props: AllowProps) => ReactNode> = {
  tool: ({ view, agent, connectors, seed, label }) => (
    <AllowToolDialog
      view={view}
      agent={agent}
      also={alsoForOf(view, agent, FOR_EVERY_AGENT.tool)}
      connectors={connectors}
      seed={toolPickOf([agent], seed.connectorId, [seed.tool])}
      prominent={false}
      label={label}
    />
  ),
  destination: ({ view, agent, seed, label }) => (
    <AddRuleDialog
      kind="destination"
      also={alsoForOf(view, agent, FOR_EVERY_AGENT.destination)}
      seed={seed}
      prominent={false}
      label={label}
    />
  ),
};

// What the agent's recent sessions were refused that a rule can allow (D155), each with Allow: the
// section always there, saying so while nothing was; its lines alone wait while they are read.
export const RefusedRecently = (props: RefusedProps) => {
  const { t } = useTranslation('policies');
  const refusals = useRefusals(props.agent);
  return (
    <section
      aria-labelledby="policy-refused"
      className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3"
    >
      <div className="flex flex-col gap-0.5">
        <h3 id="policy-refused" className="text-sm font-medium">
          {t('recent.title')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('recent.description', { count: POLICY_REFUSALS_WINDOW_DAYS })}
        </p>
      </div>
      <Async
        query={refusals}
        loading={null}
        isEmpty={(view) => view.refusals.length === 0}
        empty={<p className="text-sm text-muted-foreground">{t('recent.none')}</p>}
      >
        {(view) => <RefusedLines refusals={view.refusals} owner={props} />}
      </Async>
    </section>
  );
};

// The refused lines, each with how often, its last session and Allow.
const RefusedLines = ({
  refusals,
  owner: props,
}: {
  refusals: readonly PolicyRefusalView[];
  owner: RefusedProps;
}) => {
  const { t } = useTranslation('policies');
  return (
    <ul className="flex flex-col gap-1">
      {refusals.map((refusal) => (
        <li key={refusalKeyOf(refusal)} className="flex items-center gap-3 text-sm">
          <span className="min-w-0 flex-1 font-mono break-all">{refusalTargetOf(refusal)}</span>
          <Link
            to={inShownTenant(runPath(refusal.lastRunId))}
            className="text-xs text-muted-foreground underline-offset-4 hover:underline"
            aria-label={t('recent.lastRunLink', { facts: refusalFactsOf(refusal) })}
          >
            {refusalFactsOf(refusal)}
          </Link>
          {ALLOW[refusal.kind]({
            view: props.view,
            agent: props.agent,
            connectors: props.connectors,
            seed: refusalSeedOf(refusal, props.agent),
            label: t('recent.allow'),
          })}
        </li>
      ))}
    </ul>
  );
};
