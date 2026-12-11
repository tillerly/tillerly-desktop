import { Trash2Icon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { useRemoveCommandSecret, useRemovePolicyRule } from '../queries';
import { agentsLabelOf, type PolicyLine } from '../sections';

// Removes a rule or a command secret, after asking: the next sessions no longer get it. A removal that
// fails says why beside it. Disabled, not busy, while it is sent: an icon button has no room for a
// spinner beside its icon.
export const RemoveLineButton = ({ line }: { line: PolicyLine }) => {
  const { t } = useTranslation('policies');
  const removals = { rule: useRemovePolicyRule(), secret: useRemoveCommandSecret() };
  const removal = removals[line.source];
  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmButton
        variant="ghost"
        size="icon-sm"
        aria-label={t('remove.label', { target: line.target })}
        disabled={removal.isPending}
        title={t(`remove.titles.${line.source}`)}
        description={t('remove.description', {
          target: line.target,
          agents: agentsLabelOf(line.agents),
        })}
        confirmLabel={t('remove.confirm')}
        destructive
        onConfirm={() => removal.mutate(line.id)}
      >
        <Trash2Icon />
      </ConfirmButton>
      <ErrorNotice error={removal.error} />
    </div>
  );
};
