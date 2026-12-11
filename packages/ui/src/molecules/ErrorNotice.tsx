import { use } from 'react';
import { FieldError } from '@tillerly/ui/atoms/field';
import { ErrorSentenceContext } from './error-sentence';

// The one place that decides what a failure looks like, beside the control whose action failed, in
// the application's words for it (ErrorSentenceContext). Nothing when there is no error.
export const ErrorNotice = ({ error }: { error: unknown }) => {
  const sentenceOf = use(ErrorSentenceContext);
  if (!error) {
    return null;
  }
  return <FieldError>{sentenceOf(error)}</FieldError>;
};
