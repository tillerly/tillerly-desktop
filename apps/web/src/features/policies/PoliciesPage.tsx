import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useConnectors } from '@/features/connectors';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@tillerly/ui/atoms/tabs';
import { count } from '@tillerly/ui/lib/format/format';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { AGENT_PARAM, agentTabOf, agentTabsOf, ownCountOf, withAgentTab } from './agent-tabs';
import { AgentTab } from './components/AgentTab';
import { PolicySkeleton } from './components/PolicySkeleton';
import { usePolicy } from './queries';
import { agentLabelOf } from './sections';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';

// How many lines of the member's are for a tab's agent, beside its label, lighter; nothing for none.
const OwnCount = ({ value }: { value: number }) => {
  const { t } = useTranslation('policies');
  if (value === 0) {
    return null;
  }
  return (
    <>
      <span className="text-muted-foreground" aria-hidden="true">
        {count(value)}
      </span>
      <span className="sr-only">{t('tabs.own', { count: value })}</span>
    </>
  );
};

// A tab per agent, the one open in the URL (D155).
const AgentTabs = ({
  view,
  connectors,
}: {
  view: PolicyView;
  connectors: readonly ConnectorView[];
}) => {
  const [params, setParams] = useSearchParams();
  const open = agentTabOf(view, params.get(AGENT_PARAM));
  return (
    <Tabs
      value={open}
      onValueChange={(agent) =>
        setParams(withAgentTab(params, agentTabOf(view, agent)), { replace: true })
      }
    >
      <TabsList variant="line" className="justify-start border-b">
        {agentTabsOf(view).map((agent) => (
          <TabsTrigger key={agent} value={agent} className="flex-none gap-1.5">
            {agentLabelOf(agent)}
            <OwnCount value={ownCountOf(view, agent)} />
          </TabsTrigger>
        ))}
      </TabsList>
      {agentTabsOf(view).map((agent) => (
        <TabsContent key={agent} value={agent}>
          <AgentTab view={view} agent={agent} connectors={connectors} />
        </TabsContent>
      ))}
    </Tabs>
  );
};

// Policies (D153; by agent since D155, in the sidebar since D156): what each agent may do — the code's grants and the
// member's Policy together —, what its sessions were refused, and what the code always refuses.
export const PoliciesPage = () => {
  const { t } = useTranslation('policies');
  const policy = usePolicy();
  const connectors = useConnectors();
  return (
    <Page title={t('page.title')} description={t('page.description')}>
      <Async query={policy} loading={<PolicySkeleton />}>
        {(view) => (
          <Async query={connectors} loading={<PolicySkeleton />}>
            {(list) => <AgentTabs view={view} connectors={list} />}
          </Async>
        )}
      </Async>
    </Page>
  );
};
