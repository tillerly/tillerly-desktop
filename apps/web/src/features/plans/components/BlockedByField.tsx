import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Field, FieldLabel } from '@tillerly/ui/atoms/field';
import { positionOf } from '../drafts';
import type { PlanTicketView } from '@tillerly/contracts/plans/plans.types';

interface BlockerOptionProps {
  ticket: PlanTicketView;
  checked: boolean;
  onToggle: (ticketId: string) => void;
}

const BlockerOption = ({ ticket, checked, onToggle }: BlockerOptionProps) => {
  const id = useId();
  return (
    <Field orientation="horizontal" className="w-auto">
      <Checkbox id={id} checked={checked} onCheckedChange={() => onToggle(ticket.id)} />
      <FieldLabel htmlFor={id} className="font-normal">
        {positionOf(ticket)}
      </FieldLabel>
    </Field>
  );
};

interface BlockedByFieldProps {
  // Every other ticket draft of the plan.
  others: PlanTicketView[];
  blockedBy: readonly string[];
  onToggle: (ticketId: string) => void;
}

// The tickets this one waits for, one checkbox per other draft. Nothing for the only ticket.
export const BlockedByField = ({ others, blockedBy, onToggle }: BlockedByFieldProps) => {
  const { t } = useTranslation('plans');
  if (others.length === 0) {
    return null;
  }
  return (
    <Field>
      <FieldLabel>{t('ticketForm.blockedBy')}</FieldLabel>
      <div className="flex flex-wrap gap-4">
        {others.map((other) => (
          <BlockerOption
            key={other.id}
            ticket={other}
            checked={blockedBy.includes(other.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    </Field>
  );
};
