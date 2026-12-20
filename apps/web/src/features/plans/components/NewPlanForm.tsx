import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
import { Field, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { LeaveChangesDialog } from '@tillerly/ui/molecules/LeaveChangesDialog';
import { SchemaField } from '@tillerly/ui/molecules/SchemaField';
import { useEdits } from '@/lib/form/use-edits';
import { useLeaveGuard } from '@/lib/form/use-leave-guard';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import {
  canStartPlan,
  EMPTY_NEW_PLAN,
  NEW_PLAN_ISSUES,
  newPlanLeaveAsks,
  parseNewPlan,
  startWordOf,
} from '../form/new-plan';
import { planPath } from '@/lib/pages/paths/plans';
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
// planner reads; on success, the plan's page. Its values start empty each time it opens; leaving it
// with something typed or chosen, before the plan starts, asks whether to discard it.
export const NewPlanForm = ({ cancellable, onCancel }: NewPlanFormProps) => {
  const { t } = useTranslation('plans');
  const create = useCreatePlan();
  const navigate = useNavigate();
  const { edits: values, edit: set } = useEdits(EMPTY_NEW_PLAN);
  const form = useSchemaForm(
    () => parseNewPlan(values),
    (body) =>
      create.mutate(body, { onSuccess: (plan) => void navigate(inShownTenant(planPath(plan.id))) }),
    NEW_PLAN_ISSUES,
    create,
  );
  const leaving = useLeaveGuard(newPlanLeaveAsks(values, create.status));

  const toggleRepository = (projectId: string) =>
    set('projectIds')(toggled(values.projectIds, projectId));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('newPlan.title')}</CardTitle>
        <CardDescription>{t('newPlan.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={form.fieldsRef} onSubmit={form.onSubmit}>
          <FieldGroup>
            <div className="grid gap-4 md:grid-cols-2">
              <SchemaField form={form} name="title" label={t('newPlan.titleLabel')}>
                {(control) => (
                  <Input
                    id={control.id}
                    name={control.name}
                    value={values.title}
                    onChange={(event) => set('title')(event.target.value)}
                    placeholder={t('newPlan.titlePlaceholder')}
                    aria-invalid={control.invalid}
                    aria-describedby={control.describedBy}
                  />
                )}
              </SchemaField>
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
              form={form}
            />
            <PublishInField
              projectIds={values.projectIds}
              value={values.documentationProjectId}
              onChange={set('documentationProjectId')}
            />
            <SchemaField
              form={form}
              name="brief"
              label={t('newPlan.brief')}
              description={t('newPlan.briefDescription')}
            >
              {(control) => (
                <BoundedTextarea
                  id={control.id}
                  name={control.name}
                  rows={6}
                  value={values.brief}
                  onChange={(event) => set('brief')(event.target.value)}
                  aria-invalid={control.invalid}
                  aria-describedby={control.describedBy}
                />
              )}
            </SchemaField>
            <ErrorNotice error={create.error} />
            <Field orientation="horizontal">
              <BusyButton type="submit" busy={create.isPending} disabled={!canStartPlan(values)}>
                {t(startWordOf(create.isPending))}
              </BusyButton>
              <CancelIfCancellable shown={cancellable} onClick={onCancel} />
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <LeaveChangesDialog
        asking={leaving.asking}
        words={{
          title: t('newPlan.leave.title'),
          description: t('newPlan.leave.description'),
          confirmLabel: t('newPlan.leave.confirm'),
          keepLabel: t('newPlan.leave.keep'),
        }}
        onStay={leaving.stay}
        onLeave={leaving.leave}
      />
    </Card>
  );
};
