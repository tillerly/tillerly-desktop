import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import {
  DOCUMENTATION_PAGES,
  PROJECT_FIELD_ISSUES,
  type DocumentationPage,
  type ProjectFormValues,
} from '../form';

interface DocumentationPagesFieldsProps {
  values: ProjectFormValues;
  invalid: ReadonlySet<string>;
  onChange: (page: DocumentationPage, value: string) => void;
}

// Where the project's ADRs and domain model are in its documentation, each by its URL and optional:
// the agents read them, and a plan publishes its ADRs and terms there. Nothing while no
// Documentation connector is chosen.
export const DocumentationPagesFields = ({
  values,
  invalid,
  onChange,
}: DocumentationPagesFieldsProps) => {
  const { t } = useTranslation('workspace');
  if (values.documentationId === '') {
    return null;
  }
  return (
    <div className="grid gap-4">
      {DOCUMENTATION_PAGES.map((page) => (
        <FormField
          key={page}
          label={t(`configure.pages.${page}.label`)}
          description={t(`configure.pages.${page}.hint`)}
        >
          {(id) => (
            <>
              <Input
                id={id}
                name={page}
                type="url"
                value={values[page]}
                placeholder={t(`configure.pages.${page}.placeholder`)}
                aria-invalid={invalid.has(page)}
                onChange={(event) => onChange(page, event.target.value)}
              />
              <InvalidField field={page} invalid={invalid} issues={PROJECT_FIELD_ISSUES} />
            </>
          )}
        </FormField>
      ))}
    </div>
  );
};
