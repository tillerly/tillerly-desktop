import { z } from 'zod';
import { DESKTOP_CLIENT, DESKTOP_UPDATE_REQUIRED, DEVICE_NAME_MAX } from './desktop.constants';

// `Tillerly-Client: desktop/<version>` (D175): the request comes from Tillerly Desktop's main
// process.
export const desktopClientSchema = z.string().regex(DESKTOP_CLIENT);

// `Tillerly-Device-Name`: the machine a desktop sign-in begins on, shown with it.
export const deviceNameSchema = z.string().trim().min(1).max(DEVICE_NAME_MAX);

// The 426 of a Tillerly Desktop under the minimum: the refusal's code and words, the version
// the request named and the one it must reach, which the update screen names.
export const updateRequiredAnswerSchema = z.object({
  code: z.literal(DESKTOP_UPDATE_REQUIRED),
  message: z.string(),
  version: z.string(),
  minimum: z.string(),
});
