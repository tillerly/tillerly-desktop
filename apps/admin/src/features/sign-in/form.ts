import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { signInBodySchema } from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// What the sign-in form sends, accepted by the contract's own request schema first.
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
