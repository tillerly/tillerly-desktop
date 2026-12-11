import type { CreateOrganizationBody } from '@tillerly/contracts/organizations/organizations.types';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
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
import { NAME_ISSUES, parseOrganizationName } from '../form';
import { useCreateOrganization } from '../queries';

// The name, checked by the contract's schema first, then by the API, whose refusal is said here. Once
// made, the organization is said made and the dialog closes: the list shows it.
const OrganizationNameForm = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation('platform');
  const create = useCreateOrganization();
  const [name, setName] = useState('');
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<CreateOrganizationBody, HTMLFormElement>(
    () => parseOrganizationName(name),
    (body) =>
      create.mutate(body, {
        onSuccess: (organization) => {
          toast.success(t('newOrganization.created', { name: organization.name }));
          onDone();
        },
      }),
  );
  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('newOrganization.name')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="name"
              autoComplete="off"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={invalid.has('name')}
            />
            <InvalidField field="name" invalid={invalid} issues={NAME_ISSUES} />
          </>
        )}
      </FormField>
      <ErrorNotice error={create.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={create.isPending}>
          {t('newOrganization.submit')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// The primary action of the organizations: a dialog asking the name. The form opens empty each
// time, and keeps what it shows while it closes.
export const NewOrganizationButton = () => {
  const { t } = useTranslation('platform');
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild onClick={() => setOpened((count) => count + 1)}>
        <Button>
          <PlusIcon data-icon="inline-start" />
          {t('newOrganization.action')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('newOrganization.title')}</DialogTitle>
          <DialogDescription>{t('newOrganization.description')}</DialogDescription>
        </DialogHeader>
        <OrganizationNameForm key={opened} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
};
