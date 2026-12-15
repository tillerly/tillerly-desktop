import { z } from 'zod';
import { controlPlaneUrlSchema } from '@tillerly/runner/protocol/control/control.validators';

// What the release's build writes beside the application's main process (bundle/desktop/release.json,
// D180): the control plane it signs in to, never seen nor typed by the person. A build of development
// writes none: --url names it.
export const releaseSchema = z.object({
  controlPlane: controlPlaneUrlSchema,
});
