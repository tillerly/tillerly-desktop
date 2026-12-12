import type { ChangePasswordBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { changePasswordBodySchema } from '@tillerly/contracts/sign-ins/sign-ins.validators';
import { HOUR_MS } from '@tillerly/contracts/common/common.constants';
import { PASSWORD_LINK_TTL_MS } from '@tillerly/contracts/password-links/password-links.constants';
import { PASSWORD_MIN_LENGTH } from '@tillerly/contracts/users/users.constants';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// The passwords' forms in the control panel: Change password's values and what it sends, accepted
// by the contract's own schema first, and the API's bounds the dialogs say.
//
// The shortest password a person chooses, the API's bound.
export const PASSWORD_MIN = PASSWORD_MIN_LENGTH;

const NEW_PASSWORD_ISSUE: FieldIssue = {
  key: 'passwords:invalid.password',
  values: { min: PASSWORD_MIN },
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
