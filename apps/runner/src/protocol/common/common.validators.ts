import { z } from 'zod';
import { ID_PATTERN, ID_REFUSED } from './common.constants';

// An id the Runner makes a folder of (D176): a run's, a plan's, a project's, and the policies'
// runId — one shape, so that a job naming `..` or a path is refused before any folder is touched.
export const idSchema = z.string().regex(ID_PATTERN, { error: ID_REFUSED });
