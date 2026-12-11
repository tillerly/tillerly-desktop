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
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { FIELD_ISSUES, parseTeamName } from '../form';

interface TeamNameDialogProps {
  // The button that opens it, and gets the focus back once it closes.
  trigger: ReactNode;
  // Called as it opens: the write's last refusal is forgotten.
  onOpen: () => void;
  title: string;
  submitLabel: string;
  initialName: string;
  // Writes the name, and calls saved once it is written; its failure is said in the dialog.
  onSubmit: (body: TeamBody, saved: () => void) => void;
  busy: boolean;
  error: unknown;
}

type TeamNameFormProps = Pick<
  TeamNameDialogProps,
  'submitLabel' | 'initialName' | 'onSubmit' | 'busy' | 'error'
> & { onSaved: () => void };

// The name, checked by the contract's schema first, then by the API, whose refusal (a name the
// organization has) is said here.
const TeamNameForm = ({
  submitLabel,
  initialName,
  onSubmit,
  busy,
  error,
  onSaved,
}: TeamNameFormProps) => {
  const { t } = useTranslation('teams');
  const [name, setName] = useState(initialName);
  const {
    fieldsRef,
    invalid,
    onSubmit: submit,
  } = useSchemaForm<TeamBody, HTMLFormElement>(
    () => parseTeamName(name),
    (body) => onSubmit(body, onSaved),
  );

  return (
    <form ref={fieldsRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label={t('teamName.name')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="name"
              value={name}
              autoFocus
              onChange={(event) => setName(event.target.value)}
              aria-invalid={invalid.has('name')}
            />
            <InvalidField field="name" invalid={invalid} issues={FIELD_ISSUES} />
          </>
        )}
      </FormField>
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
export const TeamNameDialog = ({ trigger, onOpen, title, ...form }: TeamNameDialogProps) => {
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
        <TeamNameForm key={opened} {...form} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};
