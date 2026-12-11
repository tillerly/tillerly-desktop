import { useTranslation } from 'react-i18next';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { TRIAGE_WINDOWS } from '../schedule-form';

interface WindowFieldProps {
  value: string;
  onChange: (maxWindowHours: string) => void;
}

// How far back a triage reads, at most (D60): the API's windows, as it offers them.
export const WindowField = ({ value, onChange }: WindowFieldProps) => {
  const { t } = useTranslation('triage');
  return (
    <FormField label={t('window.label')}>
      {(id, describedBy) => (
        <NativeSelect
          id={id}
          aria-describedby={describedBy}
          name="maxWindowHours"
          className="w-full"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {TRIAGE_WINDOWS.map((hours) => (
            <NativeSelectOption key={hours} value={String(hours)}>
              {t('window.option', { count: hours })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
};
