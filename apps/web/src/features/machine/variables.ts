import {
  settableNameSchema,
  settableValueSchema,
  variableNameSchema,
} from '@tillerly/desktop/bridge/bridge.validators';
import type { MachineChange } from '@tillerly/desktop/bridge/bridge.types';
import type { GroupKey } from '@/lib/i18n/keys';

// The variables of the sessions on Settings › This machine (D206): the dialog of one — added, or one named
// given another value —, and the refusal of a name typed, by the bridge's own rules, which the application
// reads again.
export type VariableTarget = { kind: 'add' } | { kind: 'change'; name: string };

export type NameRefusal = 'invalid' | 'reserved' | 'taken';

const NAME_RULES: readonly {
  holds: (name: string, names: readonly string[]) => boolean;
  refusal: NameRefusal;
}[] = [
  { holds: (name) => variableNameSchema.safeParse(name).success, refusal: 'invalid' },
  { holds: (name) => settableNameSchema.safeParse(name).success, refusal: 'reserved' },
  { holds: (name, names) => !names.includes(name), refusal: 'taken' },
];

export const NAME_REFUSAL: Record<NameRefusal, GroupKey<'machine', 'variables.name'>> = {
  invalid: 'variables.name.invalid',
  reserved: 'variables.name.reserved',
  taken: 'variables.name.taken',
};

// The name the dialog writes: the one typed for a new variable, the one changed otherwise.
export const nameOf = (target: VariableTarget, typed: string): string =>
  target.kind === 'change' ? target.name : typed;

// The names a new variable may not take: those the machine has, but the one just sent, which it tells as soon
// as it is written — a moment before it answers that it was.
export const takenNamesOf = (
  names: readonly string[],
  sent: MachineChange | undefined,
): readonly string[] => {
  const written = sent?.kind === 'set_variable' ? sent.name : null;
  return names.filter((name) => name !== written);
};

// Why the name is refused: a variable changed keeps its own, which is there already.
export const nameRefusalOf = (
  target: VariableTarget,
  typed: string,
  names: readonly string[],
): NameRefusal | null =>
  target.kind === 'change'
    ? null
    : (NAME_RULES.find(({ holds }) => !holds(typed, names))?.refusal ?? null);

export const isSettableValue = (value: string): boolean =>
  settableValueSchema.safeParse(value).success;
