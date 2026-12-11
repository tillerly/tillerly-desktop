import type { CaseTable } from './cases.types';

// The handler of a value's case, called: every table of the fake that tells a union's cases apart
// casts its handler to the union here, once.
export class CasesUtils {
  handle<Union extends Record<Key, PropertyKey>, Key extends keyof Union, Context, Answer>(
    table: CaseTable<Union, Key, Context, Answer>,
    key: Key,
    value: Union,
    context: Context,
  ): Answer {
    // Each handler takes its case only, and the table holds one for every case: the handler of
    // `value`'s case takes `value` — what the compiler cannot follow through an index.
    const handler = table[value[key]] as (value: Union, context: Context) => Answer;
    return handler(value, context);
  }
}
