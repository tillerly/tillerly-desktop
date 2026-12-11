import { InfoIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { downloadUpdate, restartToUpdate } from '@/lib/desktop/desktop';
import { bannerOf, type UpdateAction } from '../update';
import { useDesktopUpdate } from '../use-update';

// A newer Tillerly Desktop, at the top of every page of the frame: available, downloading,
// ready or failed, with what the person may ask. Later hides this version until the next start; a
// newer one shows it again. In a browser, never.
export const UpdateBanner = () => {
  const { t } = useTranslation('desktopUpdate');
  const update = useDesktopUpdate();
  const [hidden, setHidden] = useState<string | null>(null);
  const banner = bannerOf(update, hidden);
  if (banner === null) {
    return null;
  }
  const lines = {
    available: t('banner.available', { version: update.version ?? '' }),
    downloading: t('banner.downloading', {
      version: update.version ?? '',
      percent: update.percent ?? 0,
    }),
    ready: t('banner.ready', { version: update.version ?? '' }),
    failed: t('failed'),
  } as const;
  const actions: Readonly<Record<UpdateAction, { label: string; act: () => void }>> = {
    download: { label: t('banner.download'), act: downloadUpdate },
    retry: { label: t('tryAgain'), act: downloadUpdate },
    restart: { label: t('banner.restart'), act: restartToUpdate },
    later: { label: t('banner.later'), act: () => setHidden(update.version) },
  };
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-6 py-2 text-sm"
    >
      <InfoIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">{lines[banner.line]}</span>
      {banner.actions.map((action) => (
        <Button
          key={action}
          size="sm"
          variant={action === 'later' ? 'ghost' : 'outline'}
          onClick={actions[action].act}
        >
          {actions[action].label}
        </Button>
      ))}
    </div>
  );
};
