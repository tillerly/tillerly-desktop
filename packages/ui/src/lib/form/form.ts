// A form checked by the contract's own request schema before it is sent (D191): the form refuses what
// the API would refuse with 400 REQUEST_REJECTED, and says so beside the field. The package takes the
// schema by the little it calls, so a contract's zod schema fits and no library of validation is a
// dependency of the interface.
//
// One issue of a refused body, as a schema reports it: the path of the field it refuses.
export interface SchemaIssue {
  readonly path: readonly PropertyKey[];
}

// What a schema answers of a body: the body as it accepts it, or the issues it refuses it for.
export type SchemaAnswer<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: { readonly issues: readonly SchemaIssue[] } };

// A request schema, as the form calls it: zod's `safeParse`.
export interface Schema<T> {
  safeParse: (body: unknown) => SchemaAnswer<T>;
}

// The schema's answer as the form reads it: the body to send, or the fields it refused, in the
// schema's order.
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
  schema: Schema<T>,
  body: unknown,
  fieldOf: FieldOf = FIRST_SEGMENT,
): FormResult<T> => {
  const parsed = schema.safeParse(body);
  if (parsed.success) {
    return { ok: true, body: parsed.data };
  }
  return { ok: false, invalid: new Set(parsed.error.issues.map((issue) => fieldOf(issue.path))) };
};

// The value of a closed list a select, a toggle or the URL names; none when it names none of them —
// never a throw on what the person, or a URL, typed.
export const oneOf = <T extends string>(options: readonly T[], value: string | null): T | null =>
  options.find((option) => option === value) ?? null;

// The option of a closed list a select's value names; the current one when it names none.
export const optionOf = <T extends string>(options: readonly T[], value: string, current: T): T =>
  oneOf(options, value) ?? current;

// What a person can be moved to: a control, never one hidden from them — Radix's checkbox gives its
// name only to a hidden input (aria-hidden, out of the tab order) beside the button it draws.
const SHOWN = ':not([aria-hidden="true"]):not(:disabled)';

const CONTROLS = 'input, select, textarea, button, [role="checkbox"], [role="radio"]';

// The first control a person can be moved to, in an element: what the focus lands on in a form shown.
export const SHOWN_CONTROL = `:is(${CONTROLS})${SHOWN}`;

// Where the focus goes for a refused field: its control, found by its name; else the first control
// shown in the field's group (`data-field`, a SchemaField's legend frame), whose controls may carry no
// name a person can be moved to.
export const focusTargetOf = (scope: ParentNode, field: string): HTMLElement | null =>
  scope.querySelector<HTMLElement>(`[name="${field}"]${SHOWN}`) ??
  scope.querySelector<HTMLElement>(`[data-field="${field}"] :is(${CONTROLS})${SHOWN}`);

// The API's refusal of the last body a form sent, as the form forgets it: whether one stands
// (`isError`), and how it goes (`reset`). A mutation of TanStack Query is one, given whole.
export interface LastRefusal {
  isError: boolean;
  reset: () => void;
}

// A form with no request behind it: no refusal ever stands.
export const NO_REFUSAL: LastRefusal = { isError: false, reset: () => undefined };

// The refusal of a form handed its write's error and its `reset` rather than the write itself: one
// stands while the error is there — none while a body is on its way, which a mutation's error never is.
export const refusalOf = (error: Error | null, reset: () => void): LastRefusal => ({
  isError: error !== null,
  reset,
});

// The refusal forgotten once the form says something else — only a refusal that stands: a body still
// on its way is never reset, which would detach its mutation from the form (TanStack's `reset`), its
// pending state gone with the request still running, and what follows its answer — a page opened, a
// dialog closed, its refusal said — never done.
export const forgetSettled = (refusal: LastRefusal): void => {
  if (refusal.isError) {
    refusal.reset();
  }
};

// After a refused submit, the first field the schema named takes the focus. The inputs are found
// by their name, which is the field of the body they fill.
export const focusFirstInvalid = (scope: ParentNode | null, invalid: ReadonlySet<string>): void => {
  const first = Array.from(invalid).at(0);
  if (first === undefined || scope === null) {
    return;
  }
  focusTargetOf(scope, first)?.focus();
};

// The field an edit was made in: its control's name, else the name its group gives it (`data-field`,
// a SchemaField's legend frame); null for an element of neither.
export const editedFieldOf = (target: EventTarget | null): string | null => {
  if (!(target instanceof Element)) return null;
  return (
    target.getAttribute('name') ??
    target.closest('[data-field]')?.getAttribute('data-field') ??
    null
  );
};

// The fields still refused once one was edited: its refusal is forgotten — the schema judges it again
// at the next submit —, the others keep theirs (D191, D230).
export const withoutField = (
  invalid: ReadonlySet<string>,
  field: string | null,
): ReadonlySet<string> => {
  // Nothing refused of it: the same set, so that an edit of a field never refused draws nothing again.
  if (field === null || !invalid.has(field)) return invalid;
  return new Set(Array.from(invalid).filter((name) => name !== field));
};

// The fields refused once an edit's forgetting comes, after its event: the edited one taken out of the
// refusal the edit saw; a refusal made since — a submit that judged the field as it is now — kept whole.
export const forgottenOf = (
  current: ReadonlySet<string>,
  refusedThen: ReadonlySet<string>,
  field: string | null,
): ReadonlySet<string> => (current === refusedThen ? withoutField(current, field) : current);
