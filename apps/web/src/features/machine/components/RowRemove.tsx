import { useTranslation } from 'react-i18next';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import type { RowWrite } from '../actions';

interface RowRemoveProps {
  // What the row names: a folder, a variable.
  name: string;
  write: RowWrite;
  onRemove: () => void;
}

// Remove, on a row of This machine: busy while its own removal runs, the focus kept on it; disabled
// while another change of the machine runs (rowWriteOf, D230).
export const RowRemove = ({ name, write, onRemove }: RowRemoveProps) => {
  const { t } = useTranslation('machine');
  return (
    <BusyButton
      variant="ghost"
      size="sm"
      busy={write.busy}
      disabled={write.disabled}
      aria-label={t('remove.named', { name })}
      onClick={onRemove}
    >
      {t('remove.label')}
    </BusyButton>
  );
};
