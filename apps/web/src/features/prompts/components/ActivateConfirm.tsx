import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { errorSentence } from '@/lib/http/error-sentence';
import { activateDescriptionOf } from '../library';
import { useActivateVersion } from '../queries';
import type {
  ActorPromptsView,
  PromptVersionSummary,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface ActivateConfirmProps {
  part: ActorPromptsView;
  // The prompt's name.
  name: string;
  // The version chosen in a menu; none: the question is closed.
  version: PromptVersionSummary | null;
  onClose: () => void;
  // The button of the menu that opened it.
  returnFocusTo: RefObject<HTMLElement | null>;
}

// Activate, asked first: every session of the actor runs the version from the next one
// (07-PROMPTS.md, the Library's confirmations). The question closes on the answer, so a refusal is a
// toast.
export const ActivateConfirm = ({
  part,
  name,
  version,
  onClose,
  returnFocusTo,
}: ActivateConfirmProps) => {
  const { t } = useTranslation('prompts');
  const activate = useActivateVersion();
  const number = version?.number ?? 0;
  return (
    <ConfirmDialog
      open={version !== null}
      onOpenChange={(open) => !open && onClose()}
      returnFocusTo={returnFocusTo}
      title={t('activate.title', { number, name })}
      description={activateDescriptionOf(part.actorType, part.active)}
      confirmLabel={t('activate.confirm', { number })}
      onConfirm={() =>
        activate.mutate(
          { actorType: part.actorType, body: { versionId: version?.id ?? '' } },
          { onError: (error) => toast.error(errorSentence(error)) },
        )
      }
    />
  );
};
