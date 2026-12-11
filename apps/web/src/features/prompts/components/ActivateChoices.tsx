import type {
  ActiveVersionView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useTranslation } from 'react-i18next';
import { DropdownMenuItem, DropdownMenuLabel } from '@tillerly/ui/atoms/dropdown-menu';
import { activateChoicesOf, runningVersionOf, versionChoiceOf } from '../library';

// On the prompt that runs: which of its versions does.
const RunningVersion = ({ prompt, active }: ActivateChoicesProps) => {
  const { t } = useTranslation('prompts');
  const running = runningVersionOf(prompt.id, active);
  if (running === null) {
    return null;
  }
  return (
    <DropdownMenuLabel className="text-xs font-normal text-text-3">
      {t('activate.runsNow', { number: running.number })}
    </DropdownMenuLabel>
  );
};

interface ActivateChoicesProps {
  prompt: PromptView;
  active: ActiveVersionView | null;
}

interface ChoicesProps extends ActivateChoicesProps {
  onChoose: (version: PromptVersionSummary) => void;
}

// The versions Activate… offers, newest first — on the prompt that runs, the others, under the line
// that says which runs (07-PROMPTS.md, Detail); with none, why.
export const ActivateChoices = ({ prompt, active, onChoose }: ChoicesProps) => {
  const { t } = useTranslation('prompts');
  const choices = activateChoicesOf(prompt, active);
  return (
    <>
      <RunningVersion prompt={prompt} active={active} />
      {choices.map((version) => (
        <DropdownMenuItem key={version.id} onSelect={() => onChoose(version)}>
          {versionChoiceOf(version)}
        </DropdownMenuItem>
      ))}
      {choices.length === 0 && <DropdownMenuItem disabled>{t('activate.none')}</DropdownMenuItem>}
    </>
  );
};
