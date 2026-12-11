import { useTranslation } from 'react-i18next';
import { type HarnessFact, harnessFactsOf } from '../facts';
import type { HarnessConfigurationView } from '@tillerly/contracts/harnesses/harnesses.types';

const FACT_STYLE: Record<HarnessFact['style'], string> = {
  phrase: '',
  path: 'font-mono break-all',
};

// What the last check found, one fact after the other: "Version 2.1.4 · /path/to/claude · checked 3
// minutes ago on MacBook". The dot is layout, not words.
export const HarnessFacts = ({ configuration }: { configuration: HarnessConfigurationView }) => {
  const { t } = useTranslation('harness');
  return (
    <ul className="flex flex-wrap gap-x-1 text-xs text-muted-foreground">
      {harnessFactsOf(configuration).map((fact, index) => (
        <li key={fact.key} className={FACT_STYLE[fact.style]}>
          {index > 0 && <span aria-hidden="true">· </span>}
          {t(fact.key, fact.values)}
        </li>
      ))}
    </ul>
  );
};
