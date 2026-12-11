import { plainErrorSentence, type ErrorSentence } from '@tillerly/ui/molecules/error-sentence';
import { errors } from '@/lib/i18n/en/errors';
import { i18n } from '@/lib/i18n/i18n';
import { ApiError } from './client';

type ErrorCode = keyof typeof errors;

const hasSentence = (code: string): code is ErrorCode => Object.hasOwn(errors, code);

// What the super admin reads about a failure: the bundle's sentence for its code when there is one,
// else the API's message, which names what was refused. Anything that is not an ApiError is a bug
// of the control panel, shown as it is. Given to the interface's package by the providers
// (ErrorSentenceContext), whose ErrorNotice shows every failure (D178).
export const errorSentence: ErrorSentence = (error) => {
  if (error instanceof ApiError) {
    const { code } = error;
    return hasSentence(code) ? i18n.t(`errors:${code}` as const) : error.message;
  }
  return plainErrorSentence(error);
};
