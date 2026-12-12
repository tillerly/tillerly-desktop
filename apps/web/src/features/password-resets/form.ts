import type {
  PasswordResetBody,
  UsePasswordResetBody,
} from '@tillerly/contracts/password-resets/password-resets.types';
import {
  passwordResetBodySchema,
  usePasswordResetBodySchema,
} from '@tillerly/contracts/password-resets/password-resets.validators';
import { PASSWORD_MIN_LENGTH } from '@tillerly/contracts/users/users.constants';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// What a password reset sends, accepted by the contract's own request schemas first.
export const parseResetEmail = (email: string): FormResult<PasswordResetBody> =>
  parseWith(passwordResetBodySchema, { email });

export interface NewPasswordValues {
  code: string;
  password: string;
}

export const EMPTY_NEW_PASSWORD: NewPasswordValues = { code: '', password: '' };

export const newPasswordWith = (
  values: NewPasswordValues,
  changed: Partial<NewPasswordValues>,
): NewPasswordValues => ({
  code: changed.code ?? values.code,
  password: changed.password ?? values.password,
});

export const parseNewPassword = (
  email: string,
  values: NewPasswordValues,
): FormResult<UsePasswordResetBody> =>
  parseWith(usePasswordResetBodySchema, { email, code: values.code, password: values.password });

export const EMAIL_ISSUES: Record<'email', FieldIssue> = {
  email: { key: 'passwordResets:invalid.email' },
};

export const PASSWORD_ISSUES: Record<'password', FieldIssue> = {
  password: { key: 'passwordResets:invalid.password', values: { min: PASSWORD_MIN_LENGTH } },
};
