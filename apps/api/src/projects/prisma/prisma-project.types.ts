import type { Prisma } from '../../generated/prisma/client';
import type {
  configurationSelect,
  connectionSelect,
  projectActorSelect,
  projectListingSelectOf,
  projectOfRepositorySelect,
  projectSelect,
} from '../project.mapper';

export type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

export type ProjectOfRepositoryRow = Prisma.ProjectGetPayload<{
  select: typeof projectOfRepositorySelect;
}>;

export type ConfigurationRow = Prisma.ProjectConfigurationGetPayload<{
  select: typeof configurationSelect;
}>;

export type ProjectListingRow = Prisma.ProjectGetPayload<{
  select: ReturnType<typeof projectListingSelectOf>;
}>;

export type ProjectActorRow = Prisma.ActorGetPayload<{ select: typeof projectActorSelect }>;

export type ConnectionRow = Prisma.ProjectConnectorGetPayload<{ select: typeof connectionSelect }>;

// A project's last finished triage, as the runs grouped by project answer it.
export interface LastTriageRow {
  projectId: string | null;
  _max: { finishedAt: Date | null };
}
