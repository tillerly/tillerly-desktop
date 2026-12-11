import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { duplicateNameOf, latestVersionOf } from '../../library';
import { useCreateAndOpen } from '../../use-create-prompt';
import type { PromptView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// Duplicate as a new prompt, from its latest version (a prompt with none has no Duplicate).
const Duplicate = ({ prompt }: { prompt: PromptView }) => {
  const { t } = useTranslation('prompts');
  const { create, createAndOpen } = useCreateAndOpen();
  const latest = latestVersionOf(prompt);
  if (latest === null) {
    return null;
  }
  return (
    <span className="flex flex-col gap-2">
      <BusyButton
        size="sm"
        busy={create.isPending}
        onClick={() =>
          createAndOpen({
            actorType: prompt.actorType,
            name: duplicateNameOf(prompt.name),
            from: { kind: 'version', versionId: latest.id },
          })
        }
      >
        {t('studio.archived.duplicate')}
      </BusyButton>
      <ErrorNotice error={create.error} />
    </span>
  );
};

// An archived prompt, opened from a session that ran it (07-PROMPTS.md, The Studio's states): the
// whole Studio read-only — no autosave, no Save version, no Activate.
export const ArchivedBand = ({ prompt }: { prompt: PromptView }) => {
  const { t } = useTranslation('prompts');
  if (!prompt.archived) {
    return null;
  }
  return (
    <div className="px-3 pt-3">
      <Notice level="info" title={t('detail.archived')} action={<Duplicate prompt={prompt} />}>
        {t('detail.archivedDescription')}
      </Notice>
    </div>
  );
};
