import type { EnvironmentChange } from '@runner/runner-app/runner-app.types';
import { settableNameSchema, settableValueSchema } from '@runner/runner-app/runner-app.validators';
import { environmentNameSchema } from '@runner/service/service.validators';
import type {
  Edits,
  NameRefusal,
  RowAction,
  RowStatus,
  VariableEdit,
  VariableRow,
} from './settings.types';

// Environment of the sessions: the variables the service records, by their names — a value
// never comes from the main process —, and the changes typed in the window until Save. A value typed
// lives here until it is sent, once, to the main process.

// A row's status, by whether the service records it and what was typed for it.
const STATUS: Readonly<Record<`${boolean}:${VariableEdit['kind'] | 'none'}`, RowStatus>> = {
  'true:none': 'kept',
  'true:set': 'changed',
  'true:unset': 'removed',
  'false:set': 'added',
  'false:unset': 'removed',
  'false:none': 'kept',
};

// The rows of Environment of the sessions and what Save sends: each variable's status and the
// actions it offers, the changes typed kept until Save, and a name or a value refused before the
// main process refuses it too.
//
// What each row offers: a removed one is only undone.
export const ROW_ACTIONS: Readonly<Record<RowStatus, readonly RowAction[]>> = {
  kept: ['change', 'remove'],
  added: ['change', 'undo'],
  changed: ['change', 'undo'],
  removed: ['undo'],
};

export const ROW_ACTION_LABEL = {
  change: 'window.environment.change',
  remove: 'window.environment.remove',
  undo: 'window.environment.undo',
} as const satisfies Readonly<Record<RowAction, string>>;

// The same, named for a screen reader by the variable.
export const ROW_ACTION_NAMED = {
  change: 'window.environment.changeNamed',
  remove: 'window.environment.removeNamed',
  undo: 'window.environment.undoNamed',
} as const satisfies Readonly<Record<RowAction, string>>;

export const ROW_STATUS_LABEL = {
  kept: null,
  added: 'window.environment.added',
  changed: 'window.environment.changed',
  removed: 'window.environment.removed',
} as const satisfies Readonly<Record<RowStatus, string | null>>;

export const NAME_REFUSAL_LABEL = {
  invalidName: 'window.environment.invalidName',
  reserved: 'window.environment.reserved',
  taken: 'window.environment.taken',
} as const satisfies Readonly<Record<NameRefusal, string>>;

export const rowsOf = (variables: readonly string[], edits: Edits): VariableRow[] => {
  const recorded = new Set(variables);
  const added = Array.from(edits.keys()).filter((name) => !recorded.has(name));
  return variables.concat(added).map((name) => ({
    name,
    status: STATUS[`${recorded.has(name)}:${edits.get(name)?.kind ?? 'none'}`],
  }));
};

export const withEdit = (edits: Edits, name: string, edit: VariableEdit): Edits =>
  new Map(edits).set(name, edit);

export const withoutEdit = (edits: Edits, name: string): Edits => {
  const next = new Map(edits);
  next.delete(name);
  return next;
};

// What Save sends: the values typed, and the names removed.
export const changeOf = (edits: Edits): EnvironmentChange => {
  const entries = Array.from(edits.entries());
  return {
    set: entries.flatMap(([name, edit]) =>
      edit.kind === 'set' ? [{ name, value: edit.value }] : [],
    ),
    unset: entries.filter(([, edit]) => edit.kind === 'unset').map(([name]) => name),
  };
};

// A name typed for a new variable: the Runner's own rule, none the Runner sets itself (the main
// process refuses them too), and not one there already.
const NAME_RULES: readonly {
  holds: (name: string, rows: readonly VariableRow[]) => boolean;
  refusal: NameRefusal;
}[] = [
  { holds: (name) => environmentNameSchema.safeParse(name).success, refusal: 'invalidName' },
  { holds: (name) => settableNameSchema.safeParse(name).success, refusal: 'reserved' },
  { holds: (name, rows) => rows.every((row) => row.name !== name), refusal: 'taken' },
];

export const nameRefusalOf = (name: string, rows: readonly VariableRow[]): NameRefusal | null =>
  NAME_RULES.find((rule) => !rule.holds(name, rows))?.refusal ?? null;

// A value typed: the main process's own bound — at most RUNNER_VALUE_MAX characters, on one line.
export const isSettableValue = (value: string): boolean =>
  settableValueSchema.safeParse(value).success;
