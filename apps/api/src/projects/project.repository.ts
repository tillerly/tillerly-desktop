import type {
  ImportedProject,
  ProjectActor,
  ProjectListing,
  ProjectRecord,
  ScannedProject,
} from './projects.interface';
import type { MemberFigure, OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { ProjectChange } from './projects-internal.interface';

// The repositories of each member (D47, D48) and their resolvers' configuration; the member's triage
// schedule of them (D39) is read with a project's listing and set by its change, the rest of it is the
// triage schedules' (TriageScheduleRepository). Every read and write of a project is of its member: another member's is not
// found, as another organization's (D40). A project on no code host is not listed.
export abstract class ProjectRepository {
  // The enabled first, then by name, with the triage schedule of the member asking.
  abstract listings(viewer: OwnerRef): Promise<ProjectListing[]>;

  abstract findListing(viewer: OwnerRef, id: string): Promise<ProjectListing | null>;

  abstract findRecord(owner: OwnerRef, id: string): Promise<ProjectRecord | null>;

  // Read in the transaction open in the call.
  abstract all(owner: OwnerRef): Promise<ProjectRecord[]>;
  // The member's projects the dashboard shows: on a code host. Read in the transaction open in
  // the call.
  abstract shown(owner: OwnerRef): Promise<ProjectRecord[]>;

  // The same, of several members of the organization, in one read.
  abstract shownOfMembers(
    tenant: TenantRef,
    memberIds: readonly string[],
  ): Promise<ProjectRecord[]>;

  // The repositories still in the folder, by name.
  abstract present(owner: OwnerRef): Promise<ProjectRecord[]>;

  abstract countExisting(owner: OwnerRef, ids: readonly string[]): Promise<number>;

  abstract countEnabled(owner: OwnerRef): Promise<number>;

  // How many projects each member of the organization has enabled, of those the dashboard shows.
  abstract countEnabledOfMembers(tenant: TenantRef): Promise<MemberFigure[]>;

  // A clone found by a scan: the member's project of its repository follows it (renamed, moved, in
  // another folder), else the project at its path takes it, else it is added (D48). False when
  // another project of the member holds its path.
  abstract saveScanned(repository: ScannedProject, owner: OwnerRef): Promise<boolean>;

  abstract markMissing(owner: OwnerRef, ids: readonly string[]): Promise<void>;

  // The member's projects of these repositories of a code host, by slug.
  abstract idsOfRepositories(
    owner: OwnerRef,
    codeHost: string,
    slugs: readonly string[],
  ): Promise<ReadonlyMap<string, string>>;

  // Repositories of the code host as the member's projects: a new one disabled and with no path,
  // one the member has already refreshed. Answers how many are new.
  abstract saveImported(owner: OwnerRef, repositories: readonly ImportedProject[]): Promise<number>;

  // The member's projects now come from their code host: none has a path, and each is present.
  // Joins the transaction open in the call (Transactions).
  abstract moveToCodeHost(owner: OwnerRef): Promise<void>;

  // The member's projects now come from their folder: one with no path is not present until a
  // scan finds its clone. Joins the transaction open in the call.
  abstract moveToFolder(owner: OwnerRef): Promise<void>;

  // Enabled, its chosen base branch, connectors, the member's triage schedule and Follow comments in
  // one transaction;
  // refused and rolled back when it leaves any member's triage on without logs.
  abstract change(owner: OwnerRef, id: string, change: ProjectChange): Promise<void>;

  // The actors a project has a configuration of, to give every project one of each.
  abstract projectActors(): Promise<ProjectActor[]>;

  abstract ensureConfiguration(projectId: string, actor: ProjectActor): Promise<void>;
}
