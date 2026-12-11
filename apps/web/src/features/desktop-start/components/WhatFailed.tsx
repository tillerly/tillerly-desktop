import { useId } from 'react';
import { useTranslation } from 'react-i18next';

// What failed, its first line in a box: a failed start's, a refused sign-in's.
export const WhatFailed = ({ line }: { line: string }) => {
  const { t } = useTranslation('desktopStart');
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-sm font-medium">
        {t('failed.whatFailed')}
      </h2>
      <pre className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs whitespace-pre-wrap text-foreground">
        <code>{line}</code>
      </pre>
    </section>
  );
};
