import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { alsoAgentsOf, type PolicyLine } from '../sections';
import { RemoveLineButton } from './RemoveLineButton';

// A line of the member's Policy in an agent's tab: its target, the other agents it is also for, and
// Remove.
export const PolicyLineRow = ({ line, agent }: { line: PolicyLine; agent: ActorType }) => {
  const { t } = useTranslation('policies');
  const also = alsoAgentsOf(line, agent);
  return (
    <li className="flex items-center gap-3 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 font-mono break-all">{line.target}</span>
      {also && <span className="text-xs text-muted-foreground">{also}</span>}
      <span className="text-xs text-muted-foreground">{t('servers.yours')}</span>
      <RemoveLineButton line={line} />
    </li>
  );
};
