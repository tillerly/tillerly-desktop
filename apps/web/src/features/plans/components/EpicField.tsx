import { useTranslation } from 'react-i18next';
import { FormField } from '@tillerly/ui/molecules/FormField';
import type { EpicChoice } from '../form/epic';
import { epicHintOf } from '../plan-epic';
import { EpicPicker } from './EpicPicker';

interface EpicFieldProps {
  value: EpicChoice;
  projectIds: string[];
  // Once a ticket is published under it, the epic cannot change.
  locked: boolean;
  onChange: (epic: EpicChoice) => void;
}

// The epic of a plan (CONTEXT.md, Epic), optional: the field and what the choice does at publish.
export const EpicField = ({ value, projectIds, locked, onChange }: EpicFieldProps) => {
  const { t } = useTranslation('plans');
  return (
    <FormField label={t('epic.label')} description={t(epicHintOf(locked, value.mode))}>
      {(id, describedBy) => (
        <EpicPicker
          id={id}
          describedBy={describedBy}
          value={value}
          projectIds={projectIds}
          disabled={locked}
          onChange={onChange}
        />
      )}
    </FormField>
  );
};
