import { useId } from 'react';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import { Switch } from '@tillerly/ui/atoms/switch';

interface SwitchFieldProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}

// A labelled on/off filter or option: "Show done", "Follow the end"...
export const SwitchField = ({ label, checked, onCheckedChange, disabled }: SwitchFieldProps) => {
  const id = useId();
  return (
    <Field orientation="horizontal" className="w-auto">
      <Switch
        id={id}
        size="sm"
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
      />
      <FieldLabel htmlFor={id} className="font-normal whitespace-nowrap">
        {label}
      </FieldLabel>
    </Field>
  );
};
