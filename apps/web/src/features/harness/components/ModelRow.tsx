import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@tillerly/ui/atoms/badge';
import { BusySwitch } from '@tillerly/ui/molecules/BusySwitch';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { MODEL_SWITCH_LOCKED, modelRowOf, type ModelRowKind } from '../configuration';
import { parseDefaultModelChange, parseEnabledChange } from '../form';
import { useUpdateHarness, useUpdateModel } from '../queries';
import type { HarnessView, ModelView } from '@tillerly/contracts/harnesses/harnesses.types';

interface ModelActionProps {
  model: ModelView;
  harnessId: string;
}

const DefaultBadge = () => {
  const { t } = useTranslation('harness');
  return <Badge>{t('models.default')}</Badge>;
};

// Make default: the model of every agent of the member, saved at once.
const MakeDefault = ({ model, harnessId }: ModelActionProps) => {
  const { t } = useTranslation('harness');
  const update = useUpdateHarness();
  return (
    <span className="flex flex-col items-end gap-1">
      <BusyButton
        variant="outline"
        size="xs"
        busy={update.isPending}
        aria-label={t('models.makeDefaultLabel', { name: model.name })}
        onClick={() => {
          const result = parseDefaultModelChange(model.id);
          if (result.ok) {
            update.mutate({ id: harnessId, body: result.body });
          }
        }}
      >
        {t('models.makeDefault')}
      </BusyButton>
      <ErrorNotice error={update.error} />
    </span>
  );
};

const Nothing = () => null;

// What a row offers beside its name: the default says so, an enabled one can be made it, one turned
// off nothing.
const MODEL_ACTION: Record<ModelRowKind, ComponentType<ModelActionProps>> = {
  default: DefaultBadge,
  enabled: MakeDefault,
  disabled: Nothing,
};

interface ModelRowProps {
  model: ModelView;
  harness: Pick<HarnessView, 'id' | 'configuration'>;
}

// One model of the harness in use: its switch, saved on change — the default's locked —, its
// name, and what it offers. The models are the code's: none is added or removed
// here. The row owns its writes, and says their refusals in it.
export const ModelRow = ({ model, harness }: ModelRowProps) => {
  const { t } = useTranslation('harness');
  const update = useUpdateModel();
  const kind = modelRowOf(model, harness.configuration);
  const Action = MODEL_ACTION[kind];
  return (
    <li className="flex flex-col gap-1 border-b border-row-border px-3 py-2 last:border-b-0">
      <div className="flex items-center gap-3">
        <BusySwitch
          checked={model.enabled}
          disabled={MODEL_SWITCH_LOCKED[kind]}
          busy={update.isPending}
          aria-label={t('models.enable', { name: model.name })}
          onCheckedChange={(checked) => {
            const result = parseEnabledChange(checked);
            if (result.ok) {
              update.mutate({ id: model.id, body: result.body });
            }
          }}
        />
        <span className="flex-1 text-sm aria-disabled:text-text-3" aria-disabled={!model.enabled}>
          {model.name}
        </span>
        <Action model={model} harnessId={harness.id} />
      </div>
      <ErrorNotice error={update.error} />
    </li>
  );
};
