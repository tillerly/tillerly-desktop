import { type RefObject, useId, useState } from 'react';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { FieldError } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useChangeMachine } from '../use-machine';
import {
  isSettableValue,
  NAME_REFUSAL,
  nameOf,
  type NameRefusal,
  nameRefusalOf,
  takenNamesOf,
  type VariableTarget,
} from '../variables';

interface VariableDialogProps {
  // None while the dialog is closed.
  target: VariableTarget | null;
  names: readonly string[];
  // The button that opened it, which the focus comes back to: the dialog is opened by its state, and
  // has no trigger of its own.
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
}

// A variable added — its name and its value — or given another value, typed again: the one it has is never
// shown. It stays open, with what was typed, until the application has written it.
export const VariableDialog = ({ target, names, returnFocus, onClose }: VariableDialogProps) => (
  <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
    {target !== null && (
      <VariableForm
        key={JSON.stringify(target)}
        target={target}
        names={names}
        returnFocus={returnFocus}
        onClose={onClose}
      />
    )}
  </Dialog>
);

interface VariableFormProps {
  target: VariableTarget;
  names: readonly string[];
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
}

const VariableForm = ({ target, names, returnFocus, onClose }: VariableFormProps) => {
  const { t } = useTranslation('machine');
  const id = useId();
  const change = useChangeMachine();
  const [typed, setTyped] = useState('');
  const [value, setValue] = useState('');
  const name = nameOf(target, typed);
  const refusal = nameRefusalOf(target, typed, takenNamesOf(names, change.variables));
  const save = () =>
    change.mutate(
      { kind: 'set_variable', name, value },
      { onSuccess: (done) => done && onClose() },
    );
  return (
    <DialogContent onCloseAutoFocus={focusBackTo(returnFocus)}>
      <form
        id={id}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t(`variables.dialog.${target.kind}.title`, { name })}</DialogTitle>
          <DialogDescription>{t(`variables.dialog.${target.kind}.description`)}</DialogDescription>
        </DialogHeader>
        <NameField target={target} typed={typed} refusal={refusal} onType={setTyped} />
        <FormField label={t('variables.value')} description={t('variables.valueHint')}>
          {(fieldId, describedBy) => (
            <Input
              id={fieldId}
              // Nobody reads it over the person's shoulder.
              type="password"
              value={value}
              autoComplete="off"
              aria-describedby={describedBy}
              onChange={(event) => setValue(event.target.value)}
            />
          )}
        </FormField>
        <FieldError>{change.data === false && t('notDone')}</FieldError>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('variables.cancel')}
          </Button>
          <BusyButton
            type="submit"
            busy={change.isPending}
            disabled={refusal !== null || !isSettableValue(value)}
          >
            {t(`variables.dialog.${target.kind}.confirm`)}
          </BusyButton>
        </DialogFooter>
      </form>
    </DialogContent>
  );
};

interface NameFieldProps {
  target: VariableTarget;
  typed: string;
  refusal: NameRefusal | null;
  onType: (name: string) => void;
}

// The name of a new variable, and the rule it is held to; one changed keeps its own, in the title.
const NameField = ({ target, typed, refusal, onType }: NameFieldProps) => {
  const { t } = useTranslation('machine');
  if (target.kind === 'change') {
    return null;
  }
  return (
    <FormField
      label={t('variables.name.label')}
      description={t(NAME_REFUSAL[refusal ?? 'invalid'])}
    >
      {(id, describedBy) => (
        <Input
          id={id}
          value={typed}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          aria-invalid={typed !== '' && refusal !== null}
          aria-describedby={describedBy}
          onChange={(event) => onType(event.target.value)}
        />
      )}
    </FormField>
  );
};
