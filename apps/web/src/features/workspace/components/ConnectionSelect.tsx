import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import type { ConnectionOption } from '../connection-options';

interface ConnectionSelectProps {
  id: string;
  // What describes it: what an empty role needs, when the field says so.
  describedBy: string | undefined;
  name: string;
  value: string;
  options: readonly ConnectionOption[];
  onChange: (connectorId: string) => void;
}

// The connector of one role: None, then the connectors the code integrates for it.
export const ConnectionSelect = ({
  id,
  describedBy,
  name,
  value,
  options,
  onChange,
}: ConnectionSelectProps) => {
  const { t } = useTranslation('workspace');
  return (
    <NativeSelect
      id={id}
      aria-describedby={describedBy}
      name={name}
      className="w-full"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <NativeSelectOption value="">{t('configure.none')}</NativeSelectOption>
      {options.map((option) => (
        <NativeSelectOption key={option.id} value={option.id}>
          {option.needsCredential
            ? t('configure.noCredential', { label: option.label })
            : option.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
};
