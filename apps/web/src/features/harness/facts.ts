import type { HarnessConfigurationView } from '@tillerly/contracts/harnesses/harnesses.types';
import { relative } from '@tillerly/ui/lib/format/format';
import type { GroupKey } from '@/lib/i18n/keys';
import { listOf } from '@/lib/optional';

// What a fact's phrase names: each fact names some, the others are empty. A type, not an interface:
// i18next takes values a dictionary may hold.
type FactValues = Record<'version' | 'path' | 'when' | 'machine', string>;

const NO_VALUES: FactValues = { version: '', path: '', when: '', machine: '' };

// The facts line of the last check, from the harness's configuration: the CLI's version, its path
// (or that it was not found), when it was checked and on which machine — a fact not known left out.
//
// A fact of the last check, as the facts line shows it: a whole phrase of the bundle, and whether it
// is a path, in code type.
export interface HarnessFact {
  key: GroupKey<'harness', 'facts'>;
  values: FactValues;
  style: 'phrase' | 'path';
}

// When it was checked, and on which machine: the member's Runner's; a check recorded
// before the Runner named its machine names none.
const checkedOf = (checkedAt: string, checkedOn: string | null): HarnessFact => ({
  key: checkedOn === null ? 'facts.checked' : 'facts.checkedOn',
  values: { ...NO_VALUES, when: relative(checkedAt), machine: checkedOn ?? '' },
  style: 'phrase',
});

// What the last check found: the version of the CLI, where it is (or that it was not found), when it
// was checked and where. A fact it does not know is left out.
export const harnessFactsOf = ({
  version,
  resolvedBinaryPath,
  checkedAt,
  checkedOn,
}: HarnessConfigurationView): HarnessFact[] => [
  ...listOf(version).map((known) => ({
    key: 'facts.version' as const,
    values: { ...NO_VALUES, version: known },
    style: 'phrase' as const,
  })),
  resolvedBinaryPath === null
    ? { key: 'facts.cliNotFound', values: NO_VALUES, style: 'phrase' }
    : { key: 'facts.path', values: { ...NO_VALUES, path: resolvedBinaryPath }, style: 'path' },
  ...listOf(checkedAt).map((at) => checkedOf(at, checkedOn)),
];
