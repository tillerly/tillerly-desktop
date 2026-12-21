import { z } from 'zod';
import { passwordSchema, signInPasswordSchema, userEmailSchema } from '../users/users.validators';
import { DESKTOP_CLIENT, DESKTOP_HEADERS, DEVICE_NAME_MAX } from './sign-ins.constants';

// `Tillerly-Client: desktop/<version>` (D175): the request comes from Tillerly Desktop's main
// process.
export const desktopClientSchema = z
  .string()
  .regex(DESKTOP_CLIENT, 'desktop/ and its version, such as desktop/1.2.3');

// `Tillerly-Device-Name`: the machine a desktop sign-in begins on, shown with it.
export const deviceNameSchema = z.string().trim().min(1).max(DEVICE_NAME_MAX);

// A sign-in (D115): the email and the password, as they were typed.
export const signInBodySchema = z.object({
  email: userEmailSchema,
  password: signInPasswordSchema,
});

// A signed-in person changes their password: the current one, as a sign-in reads it, and the new
// one, as a password is chosen.
export const changePasswordBodySchema = z.object({
  current: signInPasswordSchema,
  password: passwordSchema,
});

// Where a sign-in is begun (D175): a browser, or Tillerly Desktop's main process.
export const signInKindSchema = z.enum(['browser', 'desktop']);

// The headers of a request that begins a sign-in: Tillerly Desktop's main process says
// `Tillerly-Client: desktop/<version>` and names its machine in `Tillerly-Device-Name`; a browser sends
// neither. A `Tillerly-Client` of another shape, or with no machine named, is refused.
export const desktopClientHeadersSchema = z
  .object({
    [DESKTOP_HEADERS.client]: desktopClientSchema,
    [DESKTOP_HEADERS.deviceName]: deviceNameSchema,
  })
  .transform((headers) => ({
    kind: signInKindSchema.enum.desktop,
    deviceName: headers[DESKTOP_HEADERS.deviceName],
  }));

const browserClientHeadersSchema = z
  .object({ [DESKTOP_HEADERS.client]: z.undefined().optional() })
  .transform(() => ({ kind: signInKindSchema.enum.browser, deviceName: null }));

export const signInClientHeadersSchema = z.union([
  desktopClientHeadersSchema,
  browserClientHeadersSchema,
]);
