import { z } from 'zod';
import { DESKTOP_UPDATE_REQUIRED } from './desktop-versions.constants';

// The 426 of a Tillerly Desktop under the minimum (D173): the refusal's code and words, the version
// the request named and the one it must reach, which the update screen names.
export const updateRequiredAnswerSchema = z.object({
  code: z.literal(DESKTOP_UPDATE_REQUIRED),
  message: z.string(),
  version: z.string(),
  minimum: z.string(),
});
