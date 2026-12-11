import { PRIORITIES, STORY_POINTS, TICKET_TYPES } from '@tillerly/contracts/plans/plans.constants';
import type { TicketDraftBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { useTranslation } from 'react-i18next';
import { Field, FieldDescription, FieldGroup } from '@tillerly/ui/atoms/field';
import { Input } from '@tillerly/ui/atoms/input';
import { InvalidField } from '@tillerly/ui/molecules/InvalidField';
import { NativeSelect, NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BoundedTextarea } from '@tillerly/ui/molecules/BoundedTextarea';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useEdits } from '@/lib/form/use-edits';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { lastPositionOf, otherTicketsOf, publishedNoteOf, ticketPublished } from '../drafts';
import {
  FIRST_POSITION,
  NO_TICKET_EDITS,
  parseTicketForm,
  priorityOf,
  TICKET_ISSUES,
  ticketTypeOf,
  withTicketEdits,
  type TicketEdits,
} from '../form/ticket-draft';
import { PRIORITY, TICKET_TYPE } from '../labels';
import { useSaveTicketDraft } from '../queries';
import { toggled } from '../repositories';
import { BlockedByField } from './BlockedByField';
import { CancelButton } from './CancelButton';
import type { PlanDetailView, PlanTicketView } from '@tillerly/contracts/plans/plans.types';

// What saving a published ticket does. Nothing for a draft.
const PublishedNote = ({ ticket }: { ticket: PlanTicketView | undefined }) => {
  const { t } = useTranslation('plans');
  const note = publishedNoteOf(ticket);
  if (note === null) {
    return null;
  }
  return <FieldDescription>{t(note.label, { key: note.key })}</FieldDescription>;
};

interface TicketFormProps {
  plan: PlanDetailView;
  // The ticket edited; none for a new one.
  ticket?: PlanTicketView;
  onDone: () => void;
}

// A ticket draft, new or edited: the whole draft is sent, checked by the contract's schema first.
// The form holds only what the member changed; a published ticket keeps its repository and type.
export const TicketForm = ({ plan, ticket, onDone }: TicketFormProps) => {
  const { t } = useTranslation('plans');
  const save = useSaveTicketDraft();
  const { edits, edit } = useEdits<TicketEdits>(NO_TICKET_EDITS);
  const values = withTicketEdits(plan, ticket, edits);
  const published = ticketPublished(ticket);
  const { fieldsRef, invalid, submit } = useSchemaForm<TicketDraftBody, HTMLDivElement>(
    () => parseTicketForm(values),
    (body) => save.mutate({ planId: plan.id, id: ticket?.id, body }, { onSuccess: onDone }),
  );

  return (
    <FieldGroup ref={fieldsRef}>
      <PublishedNote ticket={ticket} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <FormField label={t('ticketForm.repository')}>
          {(id) => (
            <NativeSelect
              id={id}
              className="w-full"
              value={values.projectId}
              disabled={published}
              onChange={(event) => edit('projectId')(event.target.value)}
            >
              {plan.repositories.map((repository) => (
                <NativeSelectOption key={repository.id} value={repository.id}>
                  {repository.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField label={t('ticketForm.type')}>
          {(id) => (
            <NativeSelect
              id={id}
              className="w-full"
              value={values.type}
              disabled={published}
              onChange={(event) => edit('type')(ticketTypeOf(event.target.value, values.type))}
            >
              {TICKET_TYPES.map((type) => (
                <NativeSelectOption key={type} value={type}>
                  {t(TICKET_TYPE[type])}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField label={t('ticketForm.impactedService')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="impactedService"
                value={values.impactedService}
                onChange={(event) => edit('impactedService')(event.target.value)}
                aria-invalid={invalid.has('impactedService')}
              />
              <InvalidField field="impactedService" invalid={invalid} issues={TICKET_ISSUES} />
            </>
          )}
        </FormField>
        <FormField label={t('ticketForm.storyPoints')}>
          {(id) => (
            <NativeSelect
              id={id}
              className="w-full"
              value={values.storyPoints}
              onChange={(event) => edit('storyPoints')(event.target.value)}
            >
              {STORY_POINTS.map((points) => (
                <NativeSelectOption key={points} value={points}>
                  {points}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField label={t('ticketForm.priority')}>
          {(id) => (
            <NativeSelect
              id={id}
              className="w-full"
              value={values.priority}
              onChange={(event) =>
                edit('priority')(priorityOf(event.target.value, values.priority))
              }
            >
              {PRIORITIES.map((priority) => (
                <NativeSelectOption key={priority} value={priority}>
                  {t(PRIORITY[priority])}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField label={t('ticketForm.order')}>
          {(id) => (
            <>
              <Input
                id={id}
                name="position"
                type="number"
                min={FIRST_POSITION}
                max={lastPositionOf(plan, ticket)}
                value={values.position}
                placeholder={t('ticketForm.orderPlaceholder')}
                onChange={(event) => edit('position')(event.target.value)}
                aria-invalid={invalid.has('position')}
              />
              <InvalidField field="position" invalid={invalid} issues={TICKET_ISSUES} />
            </>
          )}
        </FormField>
      </div>
      <FormField label={t('ticketForm.title')} description={t('ticketForm.titleHint')}>
        {(id) => (
          <>
            <Input
              id={id}
              name="title"
              value={values.title}
              onChange={(event) => edit('title')(event.target.value)}
              aria-invalid={invalid.has('title')}
            />
            <InvalidField field="title" invalid={invalid} issues={TICKET_ISSUES} />
          </>
        )}
      </FormField>
      <BlockedByField
        others={otherTicketsOf(plan, ticket)}
        blockedBy={values.blockedBy}
        onToggle={(id) => edit('blockedBy')(toggled(values.blockedBy, id))}
      />
      <FormField label={t('ticketForm.description')} description={t('ticketForm.descriptionHint')}>
        {(id) => (
          <>
            <BoundedTextarea
              id={id}
              name="description"
              rows={14}
              className="font-mono text-xs"
              value={values.description}
              onChange={(event) => edit('description')(event.target.value)}
              aria-invalid={invalid.has('description')}
            />
            <InvalidField field="description" invalid={invalid} issues={TICKET_ISSUES} />
          </>
        )}
      </FormField>
      <ErrorNotice error={save.error} />
      <Field orientation="horizontal">
        <BusyButton busy={save.isPending} onClick={submit}>
          {t('drafts.save')}
        </BusyButton>
        <CancelButton onClick={onDone} />
      </Field>
    </FieldGroup>
  );
};
