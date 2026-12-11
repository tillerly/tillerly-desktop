import type { Namespace } from 'i18next';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@tillerly/ui/atoms/field';
import { issueSentenceOf, type FieldIssues } from './field-issues';

interface InvalidFieldProps {
  // The field of the body the input fills.
  field: string;
  // The fields the contract's schema refused at the last submit.
  invalid: ReadonlySet<string>;
  // What each field of the form needs, in the feature's words.
  issues: FieldIssues;
}

// What a refused field needs, beside it, announced. Nothing while the field is accepted.
export const InvalidField = ({ field, invalid, issues }: InvalidFieldProps) => {
  // Any bundle: the key names its namespace.
  const { t } = useTranslation<Namespace>();
  const issue = issues[field];
  if (!invalid.has(field) || issue === undefined) {
    return null;
  }
  return <FieldError>{issueSentenceOf(t, issue)}</FieldError>;
};
