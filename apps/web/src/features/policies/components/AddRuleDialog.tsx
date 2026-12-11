import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { AddPolicyRuleBody } from '@tillerly/contracts/policies/policies.types';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useSchemaForm } from '@/lib/form/use-schema-form';
import { parseRule, withAgents, withField, type RuleFormValues, type TypedRuleKind } from '../form';
import { useAddPolicyRule } from '../queries';
import { AgentsField } from './AgentsField';
import { LineDialog } from './LineDialog';
import { RULE_FIELDS } from './RuleFields';

interface RuleFormProps {
  kind: TypedRuleKind;
  also: readonly ActorType[];
  seed: RuleFormValues;
  onSaved: () => void;
}

// A rule of one kind: its fields and the other agents it is also for, checked by the contract's schema
// first, then by the API, whose refusal — a fixed limit of the code, a rule the member has — is said
// here.
const RuleForm = ({ kind, also, seed, onSaved }: RuleFormProps) => {
  const { t } = useTranslation('policies');
  const add = useAddPolicyRule();
  const [values, setValues] = useState<RuleFormValues>(seed);
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<AddPolicyRuleBody, HTMLFormElement>(
    () => parseRule(kind, values),
    (body) => add.mutate(body, { onSuccess: onSaved }),
  );
  const Fields = RULE_FIELDS[kind];
  return (
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Fields
        values={values}
        invalid={invalid}
        onChange={(field, value) => setValues((current) => withField(current, field, value))}
      />
      <AgentsField
        also={also}
        chosen={values.agents}
        onChange={(agents) => setValues((current) => withAgents(current, agents))}
      />
      <ErrorNotice error={add.error} />
      <DialogFooter>
        <BusyButton type="submit" busy={add.isPending}>
          {t('form.submit')}
        </BusyButton>
      </DialogFooter>
    </form>
  );
};

interface AddRuleDialogProps {
  kind: TypedRuleKind;
  also: readonly ActorType[];
  // The fields it opens with: empty for a section's Allow, filled for a refused line's.
  seed: RuleFormValues;
  prominent: boolean;
  label: string;
}

// Allows a command or a host for the tab's agent (D153, D155).
export const AddRuleDialog = ({ kind, also, seed, prominent, label }: AddRuleDialogProps) => {
  const { t } = useTranslation('policies');
  return (
    <LineDialog
      label={label}
      prominent={prominent}
      title={t(`sections.${kind}.add`)}
      description={t(`sections.${kind}.description`)}
    >
      {(onSaved) => <RuleForm kind={kind} also={also} seed={seed} onSaved={onSaved} />}
    </LineDialog>
  );
};
