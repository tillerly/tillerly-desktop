import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { grantsOf } from '../agent-tabs';
import { lineSectionsOf } from '../sections';
import { AlwaysRefused } from './AlwaysRefused';
import { LinesSection } from './LinesSection';
import { RefusedRecently } from './RefusedRecently';
import { ToolsSection } from './ToolsSection';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';

interface AgentTabProps {
  view: PolicyView;
  agent: ActorType;
  connectors: readonly ConnectorView[];
}

// One agent's tab (D155): whether it runs commands, what it was refused, its tools by server,
// then — for an agent that runs commands — its commands, network and command secrets; what the code
// always refuses last.
export const AgentTab = ({ view, agent, connectors }: AgentTabProps) => {
  const { t } = useTranslation('policies');
  const runsCommands = grantsOf(view, agent).runsCommands;
  return (
    <div className="flex max-w-3xl flex-col gap-6 pt-4">
      <p className="text-sm text-muted-foreground">
        {t(runsCommands ? 'agentLine.commands' : 'agentLine.none')}
      </p>
      <RefusedRecently view={view} agent={agent} connectors={connectors} />
      <ToolsSection view={view} agent={agent} connectors={connectors} />
      {lineSectionsOf(runsCommands).map((kind) => (
        <LinesSection key={kind} kind={kind} view={view} agent={agent} />
      ))}
      <AlwaysRefused view={view} />
    </div>
  );
};
