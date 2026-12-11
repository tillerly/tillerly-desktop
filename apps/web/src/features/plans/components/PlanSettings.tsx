import type { UpdatePlanBody, PlanDetailView } from '@tillerly/contracts/plans/plans.types';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import {
  NO_PLAN_EDITS,
  PLAN_ISSUES,
  parsePlanForm,
  withPlanEdits,
  type PlanEdits,
} from '../form/plan-settings';
import { epicLockedOf } from '../plan-epic';
import { useUpdatePlan } from '../queries';
import { EpicField } from './EpicField';
import { MarkdownBox } from './MarkdownBox';
import { PublishInField } from './PublishInField';

// The agreed design, rendered, under the form. Nothing before there is one.
const SummaryPreview = ({ summary }: { summary: string | null }) => {
  if (!summary) {
    return null;
  }
  return <MarkdownBox text={summary} />;
};

// The form of the viewer's own plan, on the Details tab under its repositories: the title, the
// summary, the epic and where it publishes. The form holds only what the member changed: a field
// nobody touched follows the plan as it is read again.
export const PlanSettings = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const update = useUpdatePlan();
  const { edits, edit, reset } = useEdits<PlanEdits>(NO_PLAN_EDITS);
  const values = withPlanEdits(plan, edits);
  const locked = epicLockedOf(plan);

  const {
    fieldsRef,
    invalid,
    submit: save,
  } = useSchemaForm<UpdatePlanBody, HTMLDivElement>(
    () => parsePlanForm(values, locked),
    (body) =>
      update.mutate(
        { id: plan.id, body },
        {
          // The form shows what the API stored, read again by the write.
          onSuccess: () => {
            reset();
            toast.success(t('planForm.saved'));
          },
        },
      ),
  );

  return (
    <FieldGroup ref={fieldsRef}>
      <FormField label={t('planForm.title')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="title"
              value={values.title}
              onChange={(event) => edit('title')(event.target.value)}
              aria-invalid={invalid.has('title')}
            />
            <InvalidField field="title" invalid={invalid} issues={PLAN_ISSUES} />
          </>
        )}
      </FormField>
      <FormField label={t('planForm.summary')} description={t('planForm.summaryHint')}>
        {(id) => (
          <>
            <BoundedTextarea
              id={id}
              name="summary"
              rows={6}
              value={values.summary}
              onChange={(event) => edit('summary')(event.target.value)}
              aria-invalid={invalid.has('summary')}
            />
            <InvalidField field="summary" invalid={invalid} issues={PLAN_ISSUES} />
          </>
        )}
      </FormField>
      <EpicField
        value={values.epic}
        projectIds={values.projectIds}
        locked={locked}
        onChange={edit('epic')}
      />
      <PublishInField
        projectIds={values.projectIds}
        value={values.documentationProjectId}
        onChange={edit('documentationProjectId')}
      />
      <ErrorNotice error={update.error} />
      <BusyButton variant="outline" className="w-fit" busy={update.isPending} onClick={save}>
        {t('planForm.save')}
      </BusyButton>
      <SummaryPreview summary={plan.summary} />
    </FieldGroup>
  );
};
