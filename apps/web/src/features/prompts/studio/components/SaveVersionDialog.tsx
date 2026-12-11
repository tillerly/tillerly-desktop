import { PROMPT_VERSION_DESCRIPTION_MAX_LENGTH } from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { useSaveVersion } from '../../queries';
import { unknownPlaceholdersOf } from '../placeholders';
import {
  descriptionCountOf,
  draftStateWordOf,
  nextVersionNumberOf,
  refusedForPlaceholders,
  unknownSentenceOf,
  versionBodyOf,
} from '../studio';
import type { StudioState } from '../use-studio';
import type {
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface SaveVersionDialogProps {
  prompt: PromptView;
  studio: StudioState;
  // Activate, the toast's action once the version is saved.
  onActivate: (version: PromptVersionSummary) => void;
}

interface SaveVersionFormProps {
  prompt: PromptView;
  studio: StudioState;
  onActivate: (version: PromptVersionSummary) => void;
  // The number of the version it saves, and the hold on it while it is sent (`null`: let go).
  number: number;
  onSending: (number: number | null) => void;
}

// Why the version was not saved: its placeholders, named, or the API's refusal.
const Refusal = ({ error, studio }: { error: unknown; studio: StudioState }) => {
  if (refusedForPlaceholders(error)) {
    return (
      <Notice
        level="error"
        title={unknownSentenceOf(
          studio.known.actors,
          unknownPlaceholdersOf(studio.text, studio.known),
        )}
      />
    );
  }
  return <ErrorNotice error={error} />;
};

// The draft could not be saved first: the version would not be what is typed.
const DraftNotSaved = ({ shown, studio }: { shown: boolean; studio: StudioState }) => {
  if (!shown) {
    return null;
  }
  return <Notice level="error" title={draftStateWordOf(studio.autosave.state)} />;
};

const SaveVersionForm = ({
  prompt,
  studio,
  onActivate,
  number,
  onSending,
}: SaveVersionFormProps) => {
  const { t } = useTranslation('prompts');
  const save = useSaveVersion();
  const [description, setDescription] = useState('');
  const [draftBehind, setDraftBehind] = useState(false);
  const saved = (version: PromptVersionSummary) => {
    studio.setSavingVersion(false);
    toast(t('studio.saveVersion.saved', { number: version.number }), {
      action: { label: t('activate.open'), onClick: () => onActivate(version) },
    });
  };
  // The draft saved first, the timer skipped: the API makes the version of the draft it has.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void studio.autosave.saveNow().then((caughtUp) => {
      setDraftBehind(!caughtUp);
      if (caughtUp) {
        onSending(number);
        save.mutate(
          { id: prompt.id, body: versionBodyOf(description) },
          { onSuccess: saved, onError: () => onSending(null) },
        );
      }
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FormField label={t('studio.saveVersion.description')}>
        {(id) => (
          <>
            <Input
              id={id}
              value={description}
              maxLength={PROMPT_VERSION_DESCRIPTION_MAX_LENGTH}
              placeholder={t('studio.saveVersion.placeholder')}
              onChange={(event) => setDescription(event.target.value)}
            />
            <span className="text-xs text-text-3">{descriptionCountOf(description.length)}</span>
          </>
        )}
      </FormField>
      <DraftNotSaved shown={draftBehind} studio={studio} />
      <Refusal error={save.error} studio={studio} />
      <DialogFooter>
        <BusyButton type="submit" busy={save.isPending}>
          {t('studio.saveVersion.confirm', { number })}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// The dialog's content. The number follows the prompt — a version saved from another tab moves it on
// — until the version is sent, then holds: the save waits for the prompt read again, which already
// has the new version, before the dialog closes, and the number would say the next one as it fades
// out. A refusal lets it go.
const SaveVersionContent = ({ prompt, studio, onActivate }: SaveVersionDialogProps) => {
  const { t } = useTranslation('prompts');
  const [sending, setSending] = useState<number | null>(null);
  const number = sending ?? nextVersionNumberOf(prompt);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('studio.saveVersion.title', { number })}</DialogTitle>
      </DialogHeader>
      <SaveVersionForm
        prompt={prompt}
        studio={studio}
        onActivate={onActivate}
        number={number}
        onSending={setSending}
      />
    </>
  );
};

// Save version (07-PROMPTS.md): an optional description, then the draft becomes the next version. A
// version naming a placeholder its actor never fills is refused, said here, the draft untouched.
export const SaveVersionDialog = ({ prompt, studio, onActivate }: SaveVersionDialogProps) => (
  <Dialog open={studio.savingVersion} onOpenChange={studio.setSavingVersion}>
    <DialogContent aria-describedby={undefined} className="sm:max-w-md">
      <SaveVersionContent prompt={prompt} studio={studio} onActivate={onActivate} />
    </DialogContent>
  </Dialog>
);
