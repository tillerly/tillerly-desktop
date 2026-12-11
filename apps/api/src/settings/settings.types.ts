import type { z } from 'zod';
import type { updateWorkspaceBodySchema, workspaceSettingsSchema } from './settings.validators';

export type UpdateWorkspaceBody = z.infer<typeof updateWorkspaceBodySchema>;

// What a write of the workspace changes; an absent field is left as it is. The source of the projects
// is changed with the projects, never here.
export type WorkspaceUpdate = Partial<Pick<WorkspaceSettings, 'reposRoot'>>;

export type WorkspaceSettings = z.infer<typeof workspaceSettingsSchema>;
