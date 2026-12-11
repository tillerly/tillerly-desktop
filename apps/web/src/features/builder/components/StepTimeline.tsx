import { useTranslation } from 'react-i18next';
import { dateTime } from '@tillerly/ui/lib/format/format';
import { TIMELINE_LABEL } from '../labels';
import type { BuilderTimelineEntry } from '@tillerly/contracts/builder/builder.types';

// What happened to the ticket, newest first: the facts of the outbox about its key.
export const StepTimeline = ({ entries }: { entries: BuilderTimelineEntry[] }) => {
  const { t } = useTranslation('builder');
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('facts.noTimeline')}</p>;
  }
  return (
    <ol className="flex flex-col gap-2">
      {entries.map((entry) => (
        <li key={`${entry.at}-${entry.name}`} className="flex flex-col text-sm">
          <span>
            {t(TIMELINE_LABEL[entry.name])}
            {entry.state && (
              <code className="ml-2 text-xs text-muted-foreground">{entry.state}</code>
            )}
          </span>
          <span className="text-xs text-muted-foreground">{dateTime(entry.at)}</span>
        </li>
      ))}
    </ol>
  );
};
