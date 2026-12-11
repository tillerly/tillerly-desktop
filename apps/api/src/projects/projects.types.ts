import type { z } from 'zod';
import type {
  branchesQuerySchema,
  importBodySchema,
  importableQuerySchema,
  projectConnectionsBodySchema,
  projectsSourceBodySchema,
  updateProjectBodySchema,
  projectViewSchema,
  scanViewSchema,
  importablePageSchema,
  importResultSchema,
  branchesViewSchema,
  scanFindingSchema,
  importableRepositoryViewSchema,
  branchViewSchema,
  ticketsConnectionViewSchema,
  documentationConnectionViewSchema,
  projectConnectionViewSchema,
  activeTriageViewSchema,
  scanResultSchema,
  activeTriageStatusSchema,
} from './projects.validators';
import type { CheckoutKind } from '@tillerly/runner/protocol/projects/projects.types';

export type UpdateProjectBody = z.infer<typeof updateProjectBodySchema>;

export type BranchesQuery = z.infer<typeof branchesQuerySchema>;

export type ImportableQuery = z.infer<typeof importableQuerySchema>;

export type ImportBody = z.infer<typeof importBodySchema>;

export type ProjectsSourceBody = z.infer<typeof projectsSourceBodySchema>;

export type ProjectConnectionsBody = z.infer<typeof projectConnectionsBodySchema>;

// The working area of a project session: its repository, with or without a worktrees folder.
export type ProjectCheckoutKind = Exclude<CheckoutKind, 'plan'>;

export type ProjectView = z.infer<typeof projectViewSchema>;

export type ScanView = z.infer<typeof scanViewSchema>;

export type ImportablePage = z.infer<typeof importablePageSchema>;

export type ImportResult = z.infer<typeof importResultSchema>;

export type BranchesView = z.infer<typeof branchesViewSchema>;

export type ScanFinding = z.infer<typeof scanFindingSchema>;

export type ImportableRepositoryView = z.infer<typeof importableRepositoryViewSchema>;

export type BranchView = z.infer<typeof branchViewSchema>;

export type TicketsConnectionView = z.infer<typeof ticketsConnectionViewSchema>;

export type DocumentationConnectionView = z.infer<typeof documentationConnectionViewSchema>;

export type ProjectConnectionView = z.infer<typeof projectConnectionViewSchema>;

export type ActiveTriageView = z.infer<typeof activeTriageViewSchema>;

export type ScanResult = z.infer<typeof scanResultSchema>;

export type ActiveTriageStatus = z.infer<typeof activeTriageStatusSchema>;
