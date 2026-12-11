import { useTranslation } from 'react-i18next';
import { Field, FieldDescription } from '@tillerly/ui/atoms/field';
import { ImportDialog } from './ImportDialog';

// The projects of a member of the code host: imported; their Runner clones them itself and fetches
// them before each session (D83), so no folder of theirs is read.
export const CodeHostSource = () => {
  const { t } = useTranslation('workspace');
  return (
    <>
      <Field orientation="horizontal" className="items-center justify-between">
        <FieldDescription>{t('import.lead')}</FieldDescription>
        <ImportDialog />
      </Field>
      <FieldDescription>{t('import.clonedByRunner')}</FieldDescription>
    </>
  );
};
