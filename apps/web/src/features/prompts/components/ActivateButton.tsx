import { ChevronDownIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ActivateChoices } from './ActivateChoices';
import { ActivateConfirm } from './ActivateConfirm';
import type {
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface ActivateButtonProps {
  part: ActorPromptsView;
  prompt: PromptView;
}

// Activate…, the detail's primary action (07-PROMPTS.md): a menu of its versions, newest first, each
// asked first; disabled until it has a version.
export const ActivateButton = ({ part, prompt }: ActivateButtonProps) => {
  const { t } = useTranslation('prompts');
  const [activating, setActivating] = useState<PromptVersionSummary | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  if (prompt.versions.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <Button disabled aria-describedby="prompt-activate-none">
          {t('activate.open')}
        </Button>
        <p id="prompt-activate-none" className="text-xs text-text-3">
          {t('activate.none')}
        </p>
      </div>
    );
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger}>
            {t('activate.open')}
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <ActivateChoices prompt={prompt} active={part.active} onChoose={setActivating} />
        </DropdownMenuContent>
      </DropdownMenu>
      <ActivateConfirm
        part={part}
        name={prompt.name}
        version={activating}
        onClose={() => setActivating(null)}
        returnFocusTo={trigger}
      />
    </>
  );
};
