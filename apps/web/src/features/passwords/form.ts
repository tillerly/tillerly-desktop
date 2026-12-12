import type { UsePasswordLinkBody } from '@tillerly/contracts/password-links/password-links.types';
import { usePasswordLinkBodySchema } from '@tillerly/contracts/password-links/password-links.validators';
import type { ChangePasswordBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { changePasswordBodySchema } from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { HOUR_MS } from '@tillerly/contracts/common/common.constants';
import { PASSWORD_LINK_TTL_MS } from '@tillerly/contracts/password-links/password-links.constants';
import { PASSWORD_MIN_LENGTH } from '@tillerly/contracts/users/users.constants';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// What the password forms send, each parsed by the contract's own request schema first: a password
// set from a link, and Change password's current and new one; with the API's shortest password and
// the hours a link stays open.
//
// The shortest password a person chooses, the API's bound.
export const PASSWORD_MIN = PASSWORD_MIN_LENGTH;

const NEW_PASSWORD_ISSUE: FieldIssue = {
  key: 'passwords:invalid.password',
  values: { min: PASSWORD_MIN },
};

// What a password link's page sends: its token and the password chosen, accepted by the contract's
// own request schema first.
export interface LinkPasswordValues {
  password: string;
}

export const EMPTY_LINK_PASSWORD: LinkPasswordValues = { password: '' };

export const parseLinkPassword = (
  token: string,
  values: LinkPasswordValues,
): FormResult<UsePasswordLinkBody> =>
  parseWith(usePasswordLinkBodySchema, { token, password: values.password });

export const LINK_FIELD_ISSUES: Record<keyof LinkPasswordValues, FieldIssue> = {
  password: NEW_PASSWORD_ISSUE,
};

// What Change password sends: the current password and the new one.
export interface ChangePasswordValues {
  current: string;
  password: string;
}

export const EMPTY_CHANGE_PASSWORD: ChangePasswordValues = { current: '', password: '' };

// The values with what changed, every field written.
export const changePasswordValuesOf = (
  values: ChangePasswordValues,
  change: Partial<ChangePasswordValues>,
): ChangePasswordValues => ({
  current: change.current ?? values.current,
  password: change.password ?? values.password,
});

export const parseChangePassword = (values: ChangePasswordValues): FormResult<ChangePasswordBody> =>
  parseWith(changePasswordBodySchema, values);

export const CHANGE_FIELD_ISSUES: Record<keyof ChangePasswordValues, FieldIssue> = {
  current: { key: 'passwords:invalid.current' },
  password: NEW_PASSWORD_ISSUE,
};

// How long a password link stays open, in the API's own bound: said in the dialog that shows it.
export const PASSWORD_LINK_HOURS = Math.round(PASSWORD_LINK_TTL_MS / HOUR_MS);
