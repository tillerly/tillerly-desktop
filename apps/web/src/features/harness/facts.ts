import type { HarnessConfigurationView } from '@tillerly/contracts/harnesses/harnesses.types';
import { relative } from '@tillerly/ui/lib/format/format';
import type { GroupKey } from '@/lib/i18n/keys';
import { listOf } from '@/lib/optional';

// What a fact's phrase names: each fact names some, the others are empty. A type, not an interface:
// i18next takes values a dictionary may hold.
type FactValues = Record<'version' | 'path' | 'when' | 'machine', string>;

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

// The values of a fact's phrase: those it names, every other one empty.
const valuesOf = (named: Partial<FactValues>): FactValues => ({
  version: named.version ?? '',
  path: named.path ?? '',
  when: named.when ?? '',
  machine: named.machine ?? '',
});

const versionOf = (version: string): HarnessFact => ({
  key: 'facts.version',
  values: valuesOf({ version }),
  style: 'phrase',
});

const pathOf = (path: string): HarnessFact => ({
  key: 'facts.path',
  values: valuesOf({ path }),
  style: 'path',
});

const CLI_NOT_FOUND: HarnessFact = {
  key: 'facts.cliNotFound',
  values: valuesOf({}),
  style: 'phrase',
};

// Where the CLI is: its path once found; that it was not found only once a check looked for it —
// before any check, the readiness's "Not checked yet" is the one state said.
const cliOf = ({
  resolvedBinaryPath,
  checkedAt,
}: Pick<HarnessConfigurationView, 'resolvedBinaryPath' | 'checkedAt'>): HarnessFact[] => {
  if (resolvedBinaryPath !== null) {
    return [pathOf(resolvedBinaryPath)];
  }
  return listOf(checkedAt).map(() => CLI_NOT_FOUND);
};

// When it was checked, and on which machine: the member's Runner's; a check recorded
// before the Runner named its machine names none.
const checkedOf = (checkedAt: string, checkedOn: string | null): HarnessFact => ({
  key: checkedOn === null ? 'facts.checked' : 'facts.checkedOn',
  values: valuesOf({ when: relative(checkedAt), machine: checkedOn ?? '' }),
  style: 'phrase',
});

// What the last check found: the version of the CLI, where it is (or that it was not found), when it
// was checked and where. A fact it does not know is left out.
export const harnessFactsOf = (configuration: HarnessConfigurationView): HarnessFact[] =>
  listOf(configuration.version)
    .map(versionOf)
    .concat(
      cliOf(configuration),
      listOf(configuration.checkedAt).map((at) => checkedOf(at, configuration.checkedOn)),
    );
