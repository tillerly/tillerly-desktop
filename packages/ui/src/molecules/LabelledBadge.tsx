import type { Namespace } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from './StatusBadge';
import type { ToneLabel } from './status-tones';

interface LabelledBadgeProps<NS extends Namespace> {
  // The namespace of the feature whose label table gives the badge.
  ns: NS;
  // The state's tone and words, from that table; live while an agent works on it now.
  badge: ToneLabel<NS> & { live?: boolean };
  // The figures its sentence states: a plural's count.
  values?: Readonly<Record<string, unknown>>;
}

// i18next checks a sentence's variables against one literal key, and a table holds a union of keys
// of a namespace the molecule does not know: the sentence is asked for through this one signature,
// where the feature's table already proved that the key exists. The one assertion of the module.
type BadgeTranslate = (key: string, values?: Readonly<Record<string, unknown>>) => string;

// The badge of a state, in the words of the feature's label table: the one place a tone and its key
// become a badge.
export function LabelledBadge<NS extends Namespace>({ ns, badge, values }: LabelledBadgeProps<NS>) {
  const { t } = useTranslation(ns);
  return (
    <StatusBadge tone={badge.tone} live={badge.live}>
      {(t as unknown as BadgeTranslate)(String(badge.label), values)}
    </StatusBadge>
  );
}
