import type { z } from 'zod';

// What a form sends is built from what the member typed and accepted by the contract's own
// request schema before it is sent: the form refuses what the API would refuse with
// 400 REQUEST_REJECTED, and says so beside the field.
//
// The schema's answer: the body to send, or the fields it refused, in the schema's order.
export type FormResult<T> = { ok: true; body: T } | { ok: false; invalid: ReadonlySet<string> };

export const NOTHING_INVALID: ReadonlySet<string> = new Set();

// Which input a refused issue names, from its path in the body: the input's name.
export type FieldOf = (path: readonly PropertyKey[]) => string;

// A flat body: the first segment of the path is the field, and the input is named after it.
export const FIRST_SEGMENT: FieldOf = (path) => String(path[0]);

// A nested body (a project's connectors, its triage): the last segment of the path is the field,
// and the input is named after it.
export const LAST_SEGMENT: FieldOf = (path) => String(path.at(-1));

export const parseWith = <T>(
  schema: z.ZodType<T>,
  body: unknown,
  fieldOf: FieldOf = FIRST_SEGMENT,
): FormResult<T> => {
  const parsed = schema.safeParse(body);
  if (parsed.success) {
    return { ok: true, body: parsed.data };
  }
  return { ok: false, invalid: new Set(parsed.error.issues.map((issue) => fieldOf(issue.path))) };
};

// An empty input is no value: the API's null. The two directions of one rule.
export const orNull = (value: string): string | null => (value === '' ? null : value);

// The one option of a closed list that has only one: a choice of one is no choice, so the form
// takes it and asks nothing. None when there is a real choice.
export const soleOptionOf = <T>(options: readonly T[]): T | null =>
  options.length === 1 ? (options[0] ?? null) : null;

// The value of a closed list a select, a toggle or the URL names; none when it names none of them —
// never a throw on what the person, or a URL, typed.
export const oneOf = <T extends string>(options: readonly T[], value: string | null): T | null =>
  options.find((option) => option === value) ?? null;

// The option of a closed list a select's value names; the current one when it names none.
export const optionOf = <T extends string>(options: readonly T[], value: string, current: T): T =>
  oneOf(options, value) ?? current;

export const inputValueOf = (value: string | null): string => value ?? '';

// After a refused submit, the first field the schema named takes the focus. The inputs are found
// by their name, which is the field of the body they fill.
export const focusFirstInvalid = (scope: ParentNode | null, invalid: ReadonlySet<string>): void => {
  const [first] = invalid;
  if (first === undefined) {
    return;
  }
  scope?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
};
