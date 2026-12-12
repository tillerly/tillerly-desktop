import type {
  RegistrationBody,
  VerifyRegistrationBody,
} from '@tillerly/contracts/registrations/registrations.types';
import {
  registrationBodySchema,
  verifyRegistrationBodySchema,
} from '@tillerly/contracts/registrations/registrations.validators';
import { PASSWORD_MIN_LENGTH } from '@tillerly/contracts/users/users.constants';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue, FieldIssues } from '@tillerly/ui/lib/form/field-issues';

// What a registration sends, accepted by the contract's own request schemas first. The password
// stays in the page's state alone — the code's step sends it again —, never in the URL, the
// router's state or a storage: a reload loses it, and the person registers again.
export interface RegistrationValues {
  name: string;
  email: string;
  password: string;
}

export const EMPTY_REGISTRATION: RegistrationValues = { name: '', email: '', password: '' };

export const parseRegistration = (values: RegistrationValues): FormResult<RegistrationBody> =>
  parseWith(registrationBodySchema, values);

// The values with the fields typed changed, every field written (the no-spread rule).
export const registrationWith = (
  values: RegistrationValues,
  changed: Partial<RegistrationValues>,
): RegistrationValues => ({
  name: changed.name ?? values.name,
  email: changed.email ?? values.email,
  password: changed.password ?? values.password,
});

// The registration asked again for a new code: the values the first step's schema accepted.
export const registrationOf = (values: RegistrationValues): RegistrationBody => ({
  email: values.email,
  name: values.name,
  password: values.password,
});

// The code, with the email and the password the registration was asked with.
export const parseVerification = (
  values: RegistrationValues,
  code: string,
): FormResult<VerifyRegistrationBody> =>
  parseWith(verifyRegistrationBodySchema, {
    email: values.email,
    code,
    password: values.password,
  });

export const FIELD_ISSUES: Record<keyof RegistrationValues, FieldIssue> = {
  name: { key: 'registrations:invalid.name' },
  email: { key: 'registrations:invalid.email' },
  password: { key: 'registrations:invalid.password', values: { min: PASSWORD_MIN_LENGTH } },
};

// The code's step names no field of its own: the code's sentence is its field's (the sign-in's
// one-time code field), and the email and the password were accepted at the first step.
export const VERIFICATION_ISSUES: FieldIssues<never> = {};
