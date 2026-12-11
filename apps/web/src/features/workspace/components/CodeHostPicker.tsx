import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { hasCodeHostChoice, type ImportChoices } from '../import-selection';

interface CodeHostPickerProps {
  choices: ImportChoices | null;
  value: string;
  onChange: (codeHost: string) => void;
}

// The code host an import reads, chosen only when the member has a credential on more than one.
export const CodeHostPicker = ({ choices, value, onChange }: CodeHostPickerProps) => {
  const { t } = useTranslation('workspace');
  if (!hasCodeHostChoice(choices)) {
    return null;
  }
  return (
    <FormField label={t('import.codeHost')}>
      {(id) => (
        <NativeSelect
          id={id}
          className="w-full"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {choices.codeHosts.map((codeHost) => (
            <NativeSelectOption key={codeHost.key} value={codeHost.key}>
              {codeHost.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};
