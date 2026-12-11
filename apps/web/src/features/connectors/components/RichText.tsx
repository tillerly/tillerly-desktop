import { Trans, useTranslation } from 'react-i18next';
import type { ConnectorsKey } from '../labels';

// The markup a sentence of the bundle may hold: a command, a path or a key in code, the steps of
// a settings page in the strong weight, and a procedure as a numbered list of its steps (D166).
const MARKUP = {
  code: <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs" />,
  strong: <span className="font-medium text-foreground" />,
  ol: <ol className="my-2 ml-5 list-decimal space-y-1" />,
  li: <li className="pl-1" />,
};

interface RichTextProps {
  i18nKey: ConnectorsKey;
  values?: Record<string, string>;
}

// A sentence of the connectors bundle with its markup. Entities (&lt;cloud id&gt;) are text.
export const RichText = ({ i18nKey, values }: RichTextProps) => {
  const { t } = useTranslation('connectors');
  return <Trans t={t} i18nKey={i18nKey} values={values} components={MARKUP} shouldUnescape />;
};
