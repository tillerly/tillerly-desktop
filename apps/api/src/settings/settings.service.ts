import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { MemberNotFound } from '../members/members.errors';
import { MembersService } from '../members/members.service';
import { MemberSettingRepository } from './member-setting.repository';
import { SettingMapper } from './setting.mapper';
import { WorkspaceRulesUtils } from './utils/workspace-rules.utils';
import type { ResolverSlotsChange } from './settings.interface';
import type { WorkspaceUpdate, WorkspaceSettings } from './settings.types';
import type { NotificationMutes } from '../notifications/notifications.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// A member's own settings (D45), and their person's settings of the machine (D179): the folder,
// the mutes and the pause, the same in every tenant of theirs.
@Injectable()
export class SettingsService {
  constructor(
    private readonly memberSettings: MemberSettingRepository,
    private readonly mapper: SettingMapper,
    private readonly rules: WorkspaceRulesUtils,
    private readonly members: MembersService,
  ) {}

  // The member's settings: none set for a member who never wrote any.
  async getWorkspace(owner: OwnerRef): Promise<WorkspaceSettings> {
    return (await this.memberSettings.find(owner)) ?? this.mapper.noWorkspace();
  }

  // Only the fields the update carries are written: the repositories folder, from the dashboard — the
  // person's, whichever tenant's page wrote it (D179). A folder is an absolute path: a relative one
  // would be read from wherever the API and the Runner were started.
  async updateWorkspace(owner: OwnerRef, update: WorkspaceUpdate): Promise<WorkspaceSettings> {
    assertNoRefusal(this.rules.folderRefusal(update));
    const userId = assertFound(
      await this.members.userIdOf(owner),
      () => new MemberNotFound(owner.memberId),
    );
    await this.memberSettings.saveFolder(userId, update);
    return this.getWorkspace(owner);
  }

  // Where all of the member's projects come from. Joins the transaction open in the call: the
  // projects move with it (D46).
  async setProjectsSource(owner: OwnerRef, source: ProjectsSource): Promise<void> {
    await this.memberSettings.saveSource(owner, source);
  }

  // The member's own number of resolvers (D58), which Actors decides and writes through these: null
  // when they never set one, as many as the organization allows (D72).
  resolverSlotsOf(owner: OwnerRef): Promise<number | null> {
    return this.memberSettings.resolverSlotsOf(owner);
  }

  saveResolverSlots(owner: OwnerRef, slots: number): Promise<void> {
    return this.memberSettings.saveResolverSlots(owner, slots);
  }

  // 0 when a resolver it turns off has a session of theirs queued or running.
  lowerResolverSlots(owner: OwnerRef, lowering: ResolverSlotsChange): Promise<number> {
    return this.memberSettings.lowerResolverSlots(owner, lowering);
  }

  // Joins the open transaction: the organization's maximum lowered brings the members above it down.
  capResolverSlots(tenant: TenantRef, maximum: number): Promise<void> {
    return this.memberSettings.capResolverSlots(tenant, maximum);
  }

  // The person's repositories folder (D179): what their Runner lists, whichever tenant asks.
  reposRootOf(userId: string): Promise<string | null> {
    return this.memberSettings.reposRootOf(userId);
  }

  // The person's notification mutes (D161, D179): the default for a person who never chose. What the
  // API filters before it tells their Runner apps, of every tenant of theirs, and what each app's
  // Notifications shows.
  async mutesOf(userId: string): Promise<NotificationMutes> {
    return (await this.memberSettings.mutesOf(userId)) ?? this.mapper.noMutes();
  }

  // Whether the person paused their sessions (D204).
  isPaused(userId: string): Promise<boolean> {
    return this.memberSettings.isPaused(userId);
  }

  savePause(userId: string, pausedAt: Date | null): Promise<void> {
    return this.memberSettings.savePause(userId, pausedAt);
  }

  // Replaced whole, from one of their Runner apps: the same on each of their machines.
  saveMutes(userId: string, mutes: NotificationMutes): Promise<NotificationMutes> {
    return this.memberSettings.saveMutes(userId, mutes);
  }
}
