// What only the dashboard's forms call, beside the schema-checked form of the interface's package
// (D191): an empty input as the API's null, a choice of one taken, a value shown in an input.
//
// An empty input is no value: the API's null. The two directions of one rule.
export const orNull = (value: string): string | null => (value === '' ? null : value);

// The one option of a closed list that has only one: a choice of one is no choice, so the form
// takes it and asks nothing. None when there is a real choice.
export const soleOptionOf = <T>(options: readonly T[]): T | null =>
  options.length === 1 ? (options[0] ?? null) : null;

export const inputValueOf = (value: string | null): string => value ?? '';
