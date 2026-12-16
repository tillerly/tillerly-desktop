import type { ResolverSlotsChange } from './settings.interface';
import type { NotificationMutes } from '../notifications/notifications.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { WorkspaceUpdate, WorkspaceSettings } from './settings.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// A member's own settings (members_settings, D45): where their projects come from and how many
// tickets their resolvers work at once (D58); and their person's settings of the machine (user_settings,
// D179): the repositories folder, the notification mutes and the pause, the same in every tenant of theirs.
export abstract class MemberSettingRepository {
  // The member's workspace — their tenant's source of projects, their person's folder —; null for no
  // such member. Joins the transaction open in the call.
  abstract find(owner: OwnerRef): Promise<WorkspaceSettings | null>;

  // Writes the fields the update carries to the person's settings (the folder is the machine's, D179),
  // their row made when they had none.
  abstract saveFolder(userId: string, update: WorkspaceUpdate): Promise<void>;

  // The person's repositories folder (D179): null when they never set one.
  abstract reposRootOf(userId: string): Promise<string | null>;

  // Writes where the member's projects come from, the row made when they had none. Joins the
  // transaction open in the call (Transactions).
  abstract saveSource(owner: OwnerRef, source: ProjectsSource): Promise<void>;

  // The member's own number of resolvers; null when they never set one: as many as the organization
  // allows (D72).
  abstract resolverSlotsOf(owner: OwnerRef): Promise<number | null>;

  // Writes the member's number of resolvers, the row made when they had none.
  abstract saveResolverSlots(owner: OwnerRef, slots: number): Promise<void>;

  // Lowers the member's number of resolvers unless one it turns off has a session of theirs queued
  // or running, in one statement. 0 when it was refused.
  abstract lowerResolverSlots(owner: OwnerRef, lowering: ResolverSlotsChange): Promise<number>;

  // Joins the open transaction: every member of the organization above this number brought down to
  // it (D72).
  abstract capResolverSlots(tenant: TenantRef, maximum: number): Promise<void>;

  // The person's notification mutes (D161, D179); null when they have no row.
  abstract mutesOf(userId: string): Promise<NotificationMutes | null>;

  // Whether the person paused their sessions (D204); false when they have no row.
  abstract isPaused(userId: string): Promise<boolean>;

  // Writes when the person paused their sessions, or that they no longer are (null), the row made when
  // they had none.
  abstract savePause(userId: string, pausedAt: Date | null): Promise<void>;

  // Writes the person's notification mutes, the row made when they had none; what it holds now.
  abstract saveMutes(userId: string, mutes: NotificationMutes): Promise<NotificationMutes>;
}
