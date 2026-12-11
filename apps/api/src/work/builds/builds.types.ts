import type { z } from 'zod';
import type { foldedBuildStateSchema } from './builds.validators';

export type FoldedBuildState = z.infer<typeof foldedBuildStateSchema>;
