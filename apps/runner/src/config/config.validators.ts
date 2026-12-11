import { z } from 'zod';

// What the Runner reads of its own package.json: its name, to know it is its own, and its version,
// which its hello says (D117).
export const runnerPackageSchema = z.object({ name: z.string(), version: z.string().min(1) });
