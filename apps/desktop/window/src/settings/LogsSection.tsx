import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Section } from './Section';

// Logs: where the service writes the Runner's, opened in the application the system opens them
// with.
export const LogsSection = ({ logs }: { logs: string | null }) => {
  const { t } = useTranslation();
  return (
    <Section
      title={t('window.logs.title')}
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={logs === null}
          onClick={() => void window.runnerApp.act('show_logs')}
        >
          {t('window.logs.show')}
        </Button>
      }
    >
      <p className="font-mono text-xs text-text-3">{logs ?? t('window.logs.none')}</p>
    </Section>
  );
};
