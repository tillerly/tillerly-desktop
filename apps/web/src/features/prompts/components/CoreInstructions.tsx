import { LockIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import { PROMPT_TEXT } from '../styles';

// Shown only once asked for: the Core instructions' text, as it is sent.
const CoreText = ({ shown, text }: { shown: boolean; text: string }) => {
  if (!shown) {
    return null;
  }
  return <pre className={PROMPT_TEXT}>{text}</pre>;
};

// The actor's Core instructions (D170): Tillerly's, always sent first, never edited — one quiet row
// that says so, and their text only when the member asks to view it, so that what they can change
// stays the document on the page.
export const CoreInstructions = ({ text }: { text: string }) => {
  const { t } = useTranslation('prompts');
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={t('defaultDetail.core')} className="flex flex-col gap-2">
      <div className="flex items-start gap-2 rounded-md bg-sidebar px-3 py-2 text-sm text-text-2">
        <LockIcon className="mt-0.5 size-3.5 shrink-0 text-text-3" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <span>{t('defaultDetail.coreNote')}</span>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? t('defaultDetail.hideCore') : t('defaultDetail.viewCore')}
          </Button>
        </div>
      </div>
      <CoreText shown={open} text={text} />
    </section>
  );
};
