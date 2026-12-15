import { z } from 'zod';

// What a failure of the file system says of itself (FileFailureUtils, BoundedWalkUtils,
// ClaudeExternalImportsUtils): a system error's code (`ENOENT`, `EACCES`, …); anything else reads as
// no code — a failure none of them reads as an absence.
export const fileFailureSchema = z.object({ code: z.string().catch('') }).catch({ code: '' });
