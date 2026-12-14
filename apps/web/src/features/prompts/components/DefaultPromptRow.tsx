import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { ChevronRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { promptsActorPath } from '@/lib/pages/paths/prompts';
import { LIBRARY_ROW, ROW_LINE, ROW_LINK, ROW_META } from '../styles';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface DefaultPromptRowProps {
  actor: ActorType;
  chosen: boolean;
  onChoose: () => void;
}

// The Default prompt, the last row of the main pane: Tillerly's, which chooses it (07-PROMPTS.md).
export const DefaultPromptRow = ({ actor, chosen, onChoose }: DefaultPromptRowProps) => {
  const { t } = useTranslation('prompts');
  return (
    <div className={cn(LIBRARY_ROW, 'border-t', chosen && SELECTED_ROW)}>
      <Link
        to={inShownTenant(promptsActorPath(actor))}
        onClick={onChoose}
        aria-current={chosen ? 'page' : undefined}
        className={ROW_LINE}
      >
        <span className={ROW_LINK}>
          <span className="font-medium">{t('defaultRow.title')}</span>
          <span className={ROW_META}>{t('defaultRow.meta')}</span>
        </span>
        <ChevronRightIcon className="size-4 text-text-3" aria-hidden />
      </Link>
    </div>
  );
};
