import { nameRefusalOf } from './environment';
import type { NameRefusal, VariableRow, VariableTarget } from './settings.types';

// The dialog's words by what it does: add a variable, or change one named.
const WORDS = {
  add: {
    title: 'window.environment.addTitle',
    description: 'window.environment.addDescription',
    confirm: 'window.environment.confirmAdd',
  },
  change: {
    title: 'window.environment.changeTitle',
    description: 'window.environment.changeDescription',
    confirm: 'window.environment.confirmChange',
  },
} as const satisfies Readonly<
  Record<VariableTarget['kind'], { title: string; description: string; confirm: string }>
>;

// The rules of the dialog that adds or changes a variable of the sessions' environment: its words
// by what it does, the name it writes, and the name's refusal when one is typed.
export const dialogWordsOf = (target: VariableTarget) => WORDS[target.kind];

// The variable's name: the one typed for a new variable, the one changed otherwise.
export const nameOf = (target: VariableTarget, typed: string): string =>
  target.kind === 'change' ? target.name : typed;

// A name is checked when it is typed for a new variable; a variable changed keeps its own.
const REFUSALS: Readonly<
  Record<VariableTarget['kind'], (name: string, rows: readonly VariableRow[]) => NameRefusal | null>
> = {
  add: nameRefusalOf,
  change: () => null,
};

export const refusalOf = (
  target: VariableTarget,
  name: string,
  rows: readonly VariableRow[],
): NameRefusal | null => REFUSALS[target.kind](name, rows);
