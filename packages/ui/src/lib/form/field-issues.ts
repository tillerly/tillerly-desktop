import type { Namespace, ParseKeys, TFunction } from 'i18next';
import { count } from '@tillerly/ui/lib/format/format';

// What a refused field says: its sentence in the feature's bundle, a form's table of them by field,
// and the contract's bounds the sentence states, in the current locale.
//
// A key of a bundle, with its namespace ('plans:invalid.title'): the molecule reads any bundle.
export type BundleKey = Extract<ParseKeys<Namespace>, `${string}:${string}`>;

// What a refused field needs: a sentence of the feature's bundle, and the schema's bounds it
// states (read from the contract by the feature, never restated).
export interface FieldIssue {
  key: BundleKey;
  values?: Readonly<Record<string, number>>;
}

// The issues of one form, by the body field each input fills: a field the form names has its
// sentence, so a `SchemaField` named after another does not compile (D191). A form's table is written
// `satisfies FieldIssues`, which keeps its names.
export type FieldIssues<F extends string = string> = { readonly [K in F]: FieldIssue };

// The bounds as the sentence states them: numbers in the current locale.
export const issueValuesOf = ({ values = {} }: FieldIssue): Record<string, string> =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [name, count(value)]));

// i18next checks a sentence's variables against one literal key, and a table holds a union of
// keys (whose variables it intersects): the sentence is asked for through this one signature,
// where the compiler still checks that the key exists. The one assertion of the module.
type IssueTranslate = (key: BundleKey, values: Readonly<Record<string, string>>) => string;

export const issueSentenceOf = (t: TFunction<Namespace>, issue: FieldIssue): string =>
  (t as IssueTranslate)(issue.key, issueValuesOf(issue));
