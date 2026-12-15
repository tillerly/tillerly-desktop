import { useTranslation } from 'react-i18next';
import type { ConfirmationLine } from '@tillerly/runner/protocol/control/control.types';

// A line as the machine runs it, whole: a command, or a command secret's variable and its command.
export const LineText = ({ line }: { line: ConfirmationLine }) => {
  const { t } = useTranslation();
  if (line.variable === null) {
    return <span className="font-mono text-sm break-all">{line.command}</span>;
  }
  return (
    <span className="font-mono text-sm break-all">
      {t('window.confirm.secretLine', { variable: line.variable, command: line.command })}
    </span>
  );
};
