import type { z } from 'zod';

// What a form of the control panel sends is built from what the super admin typed and accepted by the
// contract's own request schema before it is sent: the form refuses what the API would refuse with
// 400 REQUEST_REJECTED, and says so beside the field.
//
// The schema's answer: the body to send, or the fields it refused, in the schema's order.
export type FormResult<T> = { ok: true; body: T } | { ok: false; invalid: ReadonlySet<string> };

export const NOTHING_INVALID: ReadonlySet<string> = new Set();

// A flat body: the first segment of a refused issue's path is the field, and the input is named after
// it.
export const parseWith = <T>(schema: z.ZodType<T>, body: unknown): FormResult<T> => {
  const parsed = schema.safeParse(body);
  if (parsed.success) {
    return { ok: true, body: parsed.data };
  }
  return {
    ok: false,
    invalid: new Set(parsed.error.issues.map((issue) => String(issue.path[0]))),
  };
};

// The value of a closed list a select names; none when it names none of them — never a throw on
// what was typed.
const oneOf = <T extends string>(options: readonly T[], value: string): T | null =>
  options.find((option) => option === value) ?? null;

// The option of a closed list a select's value names; the current one when it names none.
export const optionOf = <T extends string>(options: readonly T[], value: string, current: T): T =>
  oneOf(options, value) ?? current;

// After a refused submit, the first field the schema named takes the focus. The inputs are found
// by their name, which is the field of the body they fill.
export const focusFirstInvalid = (scope: ParentNode | null, invalid: ReadonlySet<string>): void => {
  const first = Array.from(invalid).at(0);
  if (first === undefined) {
    return;
  }
  scope?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
};
