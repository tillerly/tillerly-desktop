import type { TeamBody } from '@tillerly/contracts/teams/teams.types';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { refusalOf } from '@tillerly/ui/lib/form/form';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { FIELD_ISSUES, parseTeamName } from '../form';

interface TeamNameDialogProps {
  // The button that opens it, and gets the focus back once it closes.
  trigger: ReactNode;
  // Called as it opens, and once its name is edited while a refusal stands: the write's last refusal
  // is forgotten.
  onOpen: () => void;
  title: string;
  submitLabel: string;
  initialName: string;
  // Writes the name, and calls saved once it is written; its failure is said in the dialog.
  onSubmit: (body: TeamBody, saved: () => void) => void;
  busy: boolean;
  error: Error | null;
}

type TeamNameFormProps = Pick<
  TeamNameDialogProps,
  'submitLabel' | 'initialName' | 'onSubmit' | 'busy' | 'error'
> & { onSaved: () => void; forgetError: () => void };

// The name, checked by the contract's schema first, then by the API, whose refusal (a name the
// organization has) is said here.
const TeamNameForm = ({
  submitLabel,
  initialName,
  onSubmit,
  busy,
  error,
  onSaved,
  forgetError,
}: TeamNameFormProps) => {
  const { t } = useTranslation('teams');
  const [name, setName] = useState(initialName);
  const form = useSchemaForm(
    () => parseTeamName(name),
    (body) => onSubmit(body, onSaved),
    FIELD_ISSUES,
    refusalOf(error, forgetError),
  );

  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <SchemaField form={form} name="name" label={t('teamName.name')}>
        {(control) => (
          <Input
            id={control.id}
            name={control.name}
            value={name}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>
      <ErrorNotice error={error} />
      <DialogFooter>
        <BusyButton type="submit" busy={busy}>
          {submitLabel}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// A team's name, for a new team or a renamed one. The form starts again from the name given each
// time the dialog opens, and keeps what it shows while it closes.
export const TeamNameDialog = ({
  trigger,
  onOpen,
  title,
  submitLabel,
  initialName,
  onSubmit,
  busy,
  error,
}: TeamNameDialogProps) => {
  const { t } = useTranslation('teams');
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        asChild
        onClick={() => {
          onOpen();
          setOpened((count) => count + 1);
        }}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('teamName.description')}</DialogDescription>
        </DialogHeader>
        <TeamNameForm
          key={opened}
          submitLabel={submitLabel}
          initialName={initialName}
          onSubmit={onSubmit}
          busy={busy}
          error={error}
          onSaved={() => setOpen(false)}
          forgetError={onOpen}
        />
      </DialogContent>
    </Dialog>
  );
};
