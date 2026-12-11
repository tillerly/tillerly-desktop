import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { Notice } from '@tillerly/ui/molecules/Notice';
import type { StudioState } from '../use-studio';

// The draft was saved in another tab or window since this one read it (409 DRAFT_CHANGED,
// 07-PROMPTS.md): never overwritten, typing paused until the member copies their text or loads the
// saved draft.
export const ConflictBanner = ({ studio }: { studio: StudioState }) => {
  const { t } = useTranslation('prompts');
  if (studio.autosave.state !== 'conflict') {
    return null;
  }
  return (
    <div className="px-3 pt-3">
      <Notice
        level="error"
        title={t('studio.conflict.title')}
        action={
          <span className="flex gap-2">
            <Button variant="outline" size="sm" onClick={studio.copyText}>
              {t('studio.conflict.copy')}
            </Button>
            <Button size="sm" onClick={studio.loadSaved}>
              {t('studio.conflict.load')}
            </Button>
          </span>
        }
      >
        {t('studio.conflict.description')}
      </Notice>
    </div>
  );
};
