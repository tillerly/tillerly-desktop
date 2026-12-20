import { useState, type RefObject } from 'react';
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
} from '@tillerly/ui/atoms/dialog';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { PasswordInput } from '@tillerly/ui/molecules/PasswordInput';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import {
  CHANGE_FIELD_ISSUES,
  changePasswordValuesOf,
  EMPTY_CHANGE_PASSWORD,
  PASSWORD_MIN,
  parseChangePassword,
  type ChangePasswordValues,
} from '../form';
import { useChangePassword } from '../queries';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';

interface ChangePasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where the focus goes back once it closes: the button of the menu its item was in.
  returnFocusTo: RefObject<HTMLElement | null>;
}

// The form, mounted while the dialog is open: what was typed goes when it closes.
const ChangePasswordForm = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation('passwords');
  const change = useChangePassword();
  const [values, setValues] = useState<ChangePasswordValues>(EMPTY_CHANGE_PASSWORD);
  const form = useSchemaForm(
    () => parseChangePassword(values),
    (body) =>
      change.mutate(body, {
        onSuccess: () => {
          toast.success(t('change.done'));
          onDone();
        },
      }),
    CHANGE_FIELD_ISSUES,
    change,
  );

  const set = (next: Partial<ChangePasswordValues>) =>
    setValues((current) => changePasswordValuesOf(current, next));

  return (
    // noValidate: the contract's schema says what a field needs, in the feature's words.
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <SchemaField form={form} name="current" label={t('change.current')}>
          {(control) => (
            <PasswordInput
              id={control.id}
              name={control.name}
              autoComplete="current-password"
              autoFocus
              value={values.current}
              onChange={(event) => set({ current: event.target.value })}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
        <SchemaField
          form={form}
          name="password"
          label={t('change.password')}
          description={t('change.hint', { min: PASSWORD_MIN })}
        >
          {(control) => (
            <PasswordInput
              id={control.id}
              name={control.name}
              autoComplete="new-password"
              value={values.password}
              onChange={(event) => set({ password: event.target.value })}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
      </FieldGroup>
      <ErrorNotice error={change.error} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={change.isPending} onClick={onDone}>
          {t('change.cancel')}
        </Button>
        <BusyButton type="submit" busy={change.isPending}>
          {t('change.submit')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

// Change password: the current one and the new one; the person's other sign-ins end, this one
// stays.
export const ChangePasswordDialog = ({
  open,
  onOpenChange,
  returnFocusTo,
}: ChangePasswordDialogProps) => {
  const { t } = useTranslation('passwords');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusBackTo(returnFocusTo)}>
        <DialogHeader>
          <DialogTitle>{t('change.title')}</DialogTitle>
          <DialogDescription>{t('change.description')}</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
};
