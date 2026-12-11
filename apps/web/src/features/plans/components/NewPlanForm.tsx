import type { CreatePlanBody } from '@tillerly/contracts/plans/plans.types';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { EMPTY_NEW_PLAN, NEW_PLAN_ISSUES, parseNewPlan } from '../form/new-plan';
import { planPath } from '../paths';
import { useCreatePlan } from '../queries';
import { toggled } from '../repositories';
import { CancelButton } from './CancelButton';
import { EpicField } from './EpicField';
import { PublishInField } from './PublishInField';
import { RepositoryPicker } from './RepositoryPicker';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const CancelIfCancellable = ({ shown, onClick }: { shown: boolean; onClick: () => void }) => {
  if (!shown) {
    return null;
  }
  return <CancelButton onClick={onClick} />;
};

interface NewPlanFormProps {
  cancellable: boolean;
  onCancel: () => void;
}

// A new plan (/plans/new, D146): its title, its epic, its repositories and its brief, which the
// planner reads; on success, the plan's page. Its values start empty each time it opens.
export const NewPlanForm = ({ cancellable, onCancel }: NewPlanFormProps) => {
  const { t } = useTranslation('plans');
  const create = useCreatePlan();
  const navigate = useNavigate();
  const { edits: values, edit: set } = useEdits(EMPTY_NEW_PLAN);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<CreatePlanBody, HTMLFormElement>(
    () => parseNewPlan(values),
    (body) =>
      create.mutate(body, { onSuccess: (plan) => void navigate(inShownTenant(planPath(plan.id))) }),
  );

  const toggleRepository = (projectId: string) =>
    set('projectIds')(toggled(values.projectIds, projectId));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('newPlan.title')}</CardTitle>
        <CardDescription>{t('newPlan.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={fieldsRef} onSubmit={onSubmit}>
          <FieldGroup>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label={t('newPlan.titleLabel')}>
                {(id) => (
                  <>
                    <Input
                      id={id}
                      name="title"
                      value={values.title}
                      onChange={(event) => set('title')(event.target.value)}
                      placeholder={t('newPlan.titlePlaceholder')}
                      aria-invalid={invalid.has('title')}
                    />
                    <InvalidField field="title" invalid={invalid} issues={NEW_PLAN_ISSUES} />
                  </>
                )}
              </FormField>
              <EpicField
                value={values.epic}
                projectIds={values.projectIds}
                locked={false}
                onChange={set('epic')}
              />
            </div>
            <RepositoryPicker
              selected={values.projectIds}
              onToggle={toggleRepository}
              invalid={invalid}
            />
            <PublishInField
              projectIds={values.projectIds}
              value={values.documentationProjectId}
              onChange={set('documentationProjectId')}
            />
            <FormField label={t('newPlan.brief')} description={t('newPlan.briefDescription')}>
              {(id) => (
                <>
                  <BoundedTextarea
                    id={id}
                    name="brief"
                    rows={6}
                    value={values.brief}
                    onChange={(event) => set('brief')(event.target.value)}
                    aria-invalid={invalid.has('brief')}
                  />
                  <InvalidField field="brief" invalid={invalid} issues={NEW_PLAN_ISSUES} />
                </>
              )}
            </FormField>
            <ErrorNotice error={create.error} />
            <Field orientation="horizontal">
              <BusyButton
                type="submit"
                busy={create.isPending}
                disabled={values.projectIds.length === 0}
              >
                {t(create.isPending ? 'newPlan.starting' : 'newPlan.start')}
              </BusyButton>
              <CancelIfCancellable shown={cancellable} onClick={onCancel} />
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
};
