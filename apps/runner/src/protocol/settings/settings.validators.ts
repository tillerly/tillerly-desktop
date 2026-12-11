import { z } from 'zod';
import { PROJECTS_SOURCES } from './settings.constants';

export const projectsSourceSchema = z.enum(PROJECTS_SOURCES);
