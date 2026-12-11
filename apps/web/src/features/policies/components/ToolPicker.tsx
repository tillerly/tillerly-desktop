import { useTranslation } from 'react-i18next';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@tillerly/ui/atoms/field';
import { Spinner } from '@tillerly/ui/atoms/spinner';
import { Async } from '@tillerly/ui/organisms/Async';
import { pickerLinesOf, pickerNotesOf, toggledTools } from '../picker';
import { useConnectorTools } from '../queries';
import type { ConnectorToolsView } from '@tillerly/contracts/policies/policies.types';

interface ToolPickerProps {
  connectorId: string;
  held: readonly string[];
  picked: readonly string[];
  onChange: (picked: string[]) => void;
}

// A connector's tools, read from its server now (D155): a checkbox each, the agent's own checked
// and locked; why its server could not be read, when it could not.
export const ToolPicker = ({ connectorId, held, picked, onChange }: ToolPickerProps) => {
  const { t } = useTranslation('policies');
  const tools = useConnectorTools(connectorId);
  if (connectorId === '') {
    return null;
  }
  return (
    <Async
      query={tools}
      loading={
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Spinner />
          {t('picker.reading')}
        </p>
      }
    >
      {(answer) => <PickerLines answer={answer} held={held} picked={picked} onChange={onChange} />}
    </Async>
  );
};

// The checkboxes of a connector's tools, after why its server could not be read, when it could not.
const PickerLines = ({
  answer,
  held,
  picked,
  onChange,
}: Omit<ToolPickerProps, 'connectorId'> & { answer: ConnectorToolsView }) => {
  const { t } = useTranslation('policies');
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('picker.tools')}</FieldLegend>
      {pickerNotesOf(answer).map((note) => (
        <FieldDescription key={note}>{note}</FieldDescription>
      ))}
      <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
        {pickerLinesOf(answer, held, picked).map((line) => (
          <Field key={line.name} orientation="horizontal">
            <Checkbox
              id={`tool-${line.name}`}
              name="tools"
              checked={line.checked}
              disabled={line.held}
              onCheckedChange={() => onChange(toggledTools(picked, line.name))}
            />
            <FieldLabel htmlFor={`tool-${line.name}`} className="font-mono font-normal">
              {line.label}
              {line.held && (
                <span className="font-sans text-muted-foreground">{t('picker.held')}</span>
              )}
            </FieldLabel>
          </Field>
        ))}
      </div>
    </FieldSet>
  );
};
