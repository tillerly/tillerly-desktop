import type { z } from 'zod';
import type { projectsSourceSchema } from './settings.validators';

export type ProjectsSource = z.infer<typeof projectsSourceSchema>;
