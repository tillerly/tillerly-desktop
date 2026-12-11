import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@tillerly/ui/atoms/field';
import { agentLabelOf, toggledAgents } from '../sections';

interface AgentsFieldProps {
  // The other agents the line may also be for: the tab's agent is always among its agents.
  also: readonly ActorType[];
  chosen: readonly ActorType[];
  onChange: (agents: ActorType[]) => void;
}

// The other agents a line is also for (D155): a checkbox each; nothing when there is none.
export const AgentsField = ({ also, chosen, onChange }: AgentsFieldProps) => {
  const { t } = useTranslation('policies');
  if (also.length === 0) {
    return null;
  }
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('form.alsoFor')}</FieldLegend>
      {also.map((agent) => (
        <Field key={agent} orientation="horizontal">
          <Checkbox
            id={`agent-${agent}`}
            name="agents"
            checked={chosen.includes(agent)}
            onCheckedChange={() => onChange(toggledAgents(chosen, agent))}
          />
          <FieldLabel htmlFor={`agent-${agent}`} className="font-normal">
            {agentLabelOf(agent)}
          </FieldLabel>
        </Field>
      ))}
    </FieldSet>
  );
};
