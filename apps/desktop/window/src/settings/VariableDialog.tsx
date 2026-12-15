import { useId, useState } from 'react';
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
import { Input } from '@tillerly/ui/atoms/input';
import { Label } from '@tillerly/ui/atoms/label';
import { isSettableValue, NAME_REFUSAL_LABEL } from './environment';
import { dialogWordsOf, nameOf, refusalOf } from './variable-dialog';
import type { NameRefusal, VariableRow, VariableTarget } from './settings.types';

interface VariableDialogProps {
  target: VariableTarget | null;
  rows: readonly VariableRow[];
  onClose: () => void;
  onDone: (name: string, value: string) => void;
}

// A variable added — its name and its value — or changed — its value typed again, the one it has never
// shown. The value is a password's field: nobody reads it over the member's shoulder.
export const VariableDialog = ({ target, rows, onClose, onDone }: VariableDialogProps) => {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <OpenVariableForm target={target} rows={rows} onDone={onDone} onClose={onClose} />
    </Dialog>
  );
};

// The form of the variable the dialog is open on; none while it is closed.
const OpenVariableForm = ({ target, rows, onClose, onDone }: VariableDialogProps) => {
  if (target === null) {
    return null;
  }
  return (
    <VariableForm
      key={JSON.stringify(target)}
      target={target}
      rows={rows}
      onDone={onDone}
      onClose={onClose}
    />
  );
};

const VariableForm = ({
  target,
  rows,
  onClose,
  onDone,
}: VariableDialogProps & { target: VariableTarget }) => {
  const { t } = useTranslation();
  const id = useId();
  const words = dialogWordsOf(target);
  const [typedName, setTypedName] = useState('');
  const [value, setValue] = useState('');
  const name = nameOf(target, typedName);
  const refusal = refusalOf(target, name, rows);
  const valueTaken = isSettableValue(value);
  return (
    <DialogContent>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onDone(name, value);
        }}
      >
        <DialogHeader>
          <DialogTitle>{t(words.title, { name })}</DialogTitle>
          <DialogDescription>{t(words.description)}</DialogDescription>
        </DialogHeader>
        <NameField target={target} typed={typedName} refusal={refusal} onType={setTypedName} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-value`}>{t('window.environment.value')}</Label>
          <Input
            id={`${id}-value`}
            type="password"
            value={value}
            autoComplete="off"
            aria-invalid={value !== '' && !valueTaken}
            aria-describedby={`${id}-value-hint`}
            onChange={(event) => setValue(event.target.value)}
          />
          <p id={`${id}-value-hint`} className="text-xs text-muted-foreground">
            {t('window.environment.invalidValue')}
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('window.environment.cancel')}
          </Button>
          <Button type="submit" disabled={refusal !== null || !valueTaken}>
            {t(words.confirm)}
          </Button>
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

// The name of a new variable, with the Runner's rule for one under it; a variable changed keeps its
// own, in the dialog's title.
const NameField = ({ target, typed, refusal, onType }: NameFieldProps) => {
  const { t } = useTranslation();
  const id = useId();
  if (target.kind === 'change') {
    return null;
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-name`}>{t('window.environment.name')}</Label>
      <Input
        id={`${id}-name`}
        value={typed}
        autoComplete="off"
        spellCheck={false}
        className="font-mono"
        aria-invalid={typed !== '' && refusal !== null}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onType(event.target.value)}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t(NAME_REFUSAL_LABEL[refusal ?? 'invalidName'])}
      </p>
    </div>
  );
};
