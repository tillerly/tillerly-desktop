import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { signInBodySchema } from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';
import { CODE_DIGITS } from '@/lib/form/code-steps';

// What the sign-in form sends, accepted by the contract's own request schema first; and what its
// fields and a one-time code say when they are refused.
export interface SignInValues {
  email: string;
  password: string;
}

export const EMPTY_SIGN_IN: SignInValues = { email: '', password: '' };

export const parseSignIn = (values: SignInValues): FormResult<SignInBody> =>
  parseWith(signInBodySchema, values);

export const FIELD_ISSUES: Record<keyof SignInValues, FieldIssue> = {
  email: { key: 'signIn:invalid.email' },
  password: { key: 'signIn:invalid.password' },
};

// What a refused one-time code says, beside the code's field of a registration or a reset: the
// field's own sentence, whatever the form it is in.
export const CODE_ISSUES: Record<'code', FieldIssue> = {
  code: { key: 'signIn:code.invalid', values: { digits: CODE_DIGITS } },
};
