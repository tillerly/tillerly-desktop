import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { alsoForOf } from '../agent-tabs';
import { toolPickOf } from '../form';
import { FOR_EVERY_AGENT } from '../sections';
import { serversOf } from '../servers';
import { AllowToolDialog } from './AllowToolDialog';
import { SectionHeader } from './SectionHeader';
import { ServerRow } from './ServerRow';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { PolicyView } from '@tillerly/contracts/policies/policies.types';

interface ToolsSectionProps {
  view: PolicyView;
  agent: ActorType;
  connectors: readonly ConnectorView[];
}

// The agent's tools, by MCP server: the code's and the member's together (D155), and Allow a
// tool.
export const ToolsSection = ({ view, agent, connectors }: ToolsSectionProps) => {
  const { t } = useTranslation('policies');
  return (
    <section aria-labelledby="policy-tool" className="flex flex-col gap-2">
      <SectionHeader
        id="policy-tool"
        title={t('sections.tool.title')}
        description={t('sections.tool.description')}
        action={
          <AllowToolDialog
            view={view}
            agent={agent}
            also={alsoForOf(view, agent, FOR_EVERY_AGENT.tool)}
            connectors={connectors}
            seed={toolPickOf([agent], '', [])}
            prominent
            label={t('sections.tool.add')}
          />
        }
      />
      <ul className="flex flex-col divide-y rounded-md border">
        {serversOf(view, agent).map((server) => (
          <ServerRow key={server.key} server={server} agent={agent} />
        ))}
      </ul>
    </section>
  );
};
