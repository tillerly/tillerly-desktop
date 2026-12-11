import { z } from 'zod';
import { projectsSourceSchema } from '@tillerly/runner/protocol/settings/settings.validators';

export const updateWorkspaceBodySchema = z.object({
  reposRoot: z.string().trim().nullable().optional(),
});

// A member's own settings (D45): the folder their repositories are in, on their Runner's machine,
// and where all of their projects come from.
export const workspaceSettingsSchema = z.object({
  reposRoot: z.string().nullable(),
  projectsSource: projectsSourceSchema,
});
