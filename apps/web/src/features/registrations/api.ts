import { REGISTRATIONS_PATH } from '@tillerly/contracts/registrations/registrations.constants';
import type {
  RegistrationBody,
  VerifiedRegistrationView,
  VerifyRegistrationBody,
} from '@tillerly/contracts/registrations/registrations.types';
import { http } from '@/lib/http/client';

const REGISTRATIONS = `/${REGISTRATIONS_PATH}`;

// A registration, through the API: asked for an email, then verified by its code.
//
// A registration asked (D174): 202 at once, its code sent after the answer. Asked again, it is a
// new code to the same email.
export const register = (body: RegistrationBody) => http.post<void>(REGISTRATIONS, body);

// Its code, with the password it was asked with: the person's own tenant, and the sign-in's
// cookie.
export const verifyRegistration = (body: VerifyRegistrationBody) =>
  http.post<VerifiedRegistrationView>(`${REGISTRATIONS}/verify`, body);
