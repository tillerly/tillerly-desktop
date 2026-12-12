import { useTranslation } from 'react-i18next';
import { Input } from '@tillerly/ui/atoms/input';
import type { SchemaFields } from '@tillerly/ui/lib/form/schema-field';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import {
  DOCUMENTATION_PAGES,
  type DocumentationPage,
  type ProjectFormValues,
  type ProjectIssueField,
} from '../form';

interface DocumentationPagesFieldsProps {
  values: ProjectFormValues;
  form: SchemaFields<ProjectIssueField>;
  onChange: (page: DocumentationPage, value: string) => void;
}

// Where the project's ADRs and domain model are in its documentation, each by its URL and optional:
// the agents read them, and a plan publishes its ADRs and terms there. Nothing while no
// Documentation connector is chosen.
export const DocumentationPagesFields = ({
  values,
  form,
  onChange,
}: DocumentationPagesFieldsProps) => {
  const { t } = useTranslation('workspace');
  if (values.documentationId === '') {
    return null;
  }
  return (
    <div className="grid gap-4">
      {DOCUMENTATION_PAGES.map((page) => (
        <SchemaField
          key={page}
          form={form}
          name={page}
          label={t(`configure.pages.${page}.label`)}
          description={t(`configure.pages.${page}.hint`)}
        >
          {(control) => (
            <Input
              id={control.id}
              name={control.name}
              type="url"
              value={values[page]}
              placeholder={t(`configure.pages.${page}.placeholder`)}
              onChange={(event) => onChange(page, event.target.value)}
              aria-invalid={control.invalid}
              aria-describedby={control.describedBy}
            />
          )}
        </SchemaField>
      ))}
    </div>
  );
};
