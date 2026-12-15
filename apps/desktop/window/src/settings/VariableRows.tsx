import { useTranslation } from 'react-i18next';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Button } from '@tillerly/ui/atoms/button';
import { ROW_ACTION_LABEL, ROW_ACTION_NAMED, ROW_ACTIONS, ROW_STATUS_LABEL } from './environment';
import type { RowAction, VariableRow } from './settings.types';

interface VariableRowsProps {
  rows: readonly VariableRow[];
  editable: boolean;
  onAction: (action: RowAction, name: string) => void;
}

// The variables, each by its name and a value hidden, what was done to it until Save, and its actions.
export const VariableRows = ({ rows, editable, onAction }: VariableRowsProps) => {
  const { t } = useTranslation();
  if (rows.length === 0) {
    return <p className="text-text-3">{t('window.environment.empty')}</p>;
  }
  return (
    <ul className="flex flex-col">
      {rows.map((row) => (
        <li
          key={row.name}
          className="flex items-center justify-between gap-3 border-b border-row-border py-2 last:border-b-0"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate font-mono text-sm">{row.name}</span>
            <span aria-hidden className="font-mono text-xs text-text-3">
              {t('window.environment.hidden')}
            </span>
            <StatusBadge label={ROW_STATUS_LABEL[row.status]} />
          </div>
          <div className="flex gap-1">
            {ROW_ACTIONS[row.status].map((action) => (
              <Button
                key={action}
                variant="ghost"
                size="sm"
                disabled={!editable}
                aria-label={t(ROW_ACTION_NAMED[action], { name: row.name })}
                onClick={() => onAction(action, row.name)}
              >
                {t(ROW_ACTION_LABEL[action])}
              </Button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
};

const StatusBadge = ({
  label,
}: {
  label: (typeof ROW_STATUS_LABEL)[keyof typeof ROW_STATUS_LABEL];
}) => {
  const { t } = useTranslation();
  if (label === null) {
    return null;
  }
  return <Badge variant="secondary">{t(label)}</Badge>;
};
