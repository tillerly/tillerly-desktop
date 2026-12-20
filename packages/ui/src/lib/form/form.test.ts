import { afterEach, describe, expect, test } from 'vitest';
import {
  focusFirstInvalid,
  forgetSettled,
  LAST_SEGMENT,
  NO_REFUSAL,
  refusalOf,
  oneOf,
  optionOf,
  parseWith,
  type Schema,
  type SchemaAnswer,
} from './form';

// The schema-checked form's reading of a schema: `parseWith` answers the body a schema accepts, or the
// refused fields named by the first or the last segment of their path; `oneOf` and `optionOf` read a
// value of a closed list, else none or the current one, never a throw; `focusFirstInvalid` focuses the
// first refused input by its name. The schemas are stand-ins with zod's `safeParse` shape: the
// package depends on no library of validation.
interface Project {
  name: string;
  triage: { everyHours: number };
}

const accepting = (body: Project): Schema<Project> => ({
  safeParse: (): SchemaAnswer<Project> => ({ success: true, data: body }),
});

const refusing = (paths: readonly (readonly PropertyKey[])[]): Schema<Project> => ({
  safeParse: (): SchemaAnswer<Project> => ({
    success: false,
    error: { issues: paths.map((path) => ({ path })) },
  }),
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('parseWith', () => {
  test('Given a body the schema accepts, when it is parsed, then it is the body the schema answered', () => {
    const body = { name: 'checkout', triage: { everyHours: 6 } };

    expect(parseWith(accepting(body), {})).toEqual({ ok: true, body });
  });

  test('Given a flat body refused, when it is parsed, then each refused field is named by the first segment of its path, in the schema’s order', () => {
    const result = parseWith(refusing([['name'], ['triage', 'everyHours']]), {});

    expect(result).toEqual({ ok: false, invalid: new Set(['name', 'triage']) });
  });

  test('Given a nested body refused, when it is parsed by the last segment, then the refused field is the input named after it', () => {
    const result = parseWith(refusing([['triage', 'everyHours']]), {}, LAST_SEGMENT);

    expect(result).toEqual({ ok: false, invalid: new Set(['everyHours']) });
  });
});

describe('oneOf and optionOf', () => {
  const MODES = ['off', 'every'] as const;

  test('Given a value of the list, when it is read, then it is that value', () => {
    expect(oneOf(MODES, 'every')).toBe('every');
    expect(optionOf(MODES, 'every', 'off')).toBe('every');
  });

  test('Given a value the list does not hold, or none, when it is read, then it is none, or the current one — never a throw', () => {
    expect([oneOf(MODES, 'weekly'), oneOf(MODES, null), oneOf(MODES, '')]).toEqual([
      null,
      null,
      null,
    ]);
    expect(optionOf(MODES, 'weekly', 'off')).toBe('off');
  });
});

describe('focusFirstInvalid', () => {
  test('Given refused fields, when the focus moves, then it is on the first one’s input, found by its name', () => {
    document.body.innerHTML = '<input name="term" /><input name="definition" />';

    focusFirstInvalid(document.body, new Set(['definition', 'term']));

    expect(document.activeElement?.getAttribute('name')).toBe('definition');
  });

  test('Given nothing refused, when the focus would move, then it stays where it is', () => {
    document.body.innerHTML = '<input name="term" />';

    focusFirstInvalid(document.body, new Set());

    expect(document.activeElement).toBe(document.body);
  });
});

// The API's refusal of the last body sent, forgotten only while it stands: a body still on its way is
// never reset, its write left to finish.
describe('forgetSettled', () => {
  test('Given a refusal that stands, when it is forgotten, then its write is reset; a body on its way, or no request, never is', () => {
    const resets: string[] = [];
    const reset = (which: string) => () => resets.push(which);

    forgetSettled({ isError: true, reset: reset('refused') });
    forgetSettled({ isError: false, reset: reset('on its way') });
    forgetSettled(NO_REFUSAL);

    expect(resets).toEqual(['refused']);
  });

  test('Given a write handed as its error and its reset, when its refusal is read, then one stands while the error is there', () => {
    const reset = () => undefined;

    expect(refusalOf(new Error('Refused'), reset)).toEqual({ isError: true, reset });
    expect(refusalOf(null, reset)).toEqual({ isError: false, reset });
  });
});
