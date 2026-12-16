import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { MemberSettingRepository } from '../member-setting.repository';
import { SettingMapper, userMutesSelect, workspaceSelect } from '../setting.mapper';
import { ACTIVE_RUN_STATUSES } from '../../runs/runs.constants';
import type { ResolverSlotsChange } from '../settings.interface';
import type { NotificationMutes } from '../../notifications/notifications.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { WorkspaceUpdate, WorkspaceSettings } from '../settings.types';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';

// A member's settings and their person's in PostgreSQL: `members_settings`, one row per member —
// where their projects come from, their resolvers — and `user_settings`, one row per person (D179)
// — the repositories folder, the notification mutes, the pause. A member's workspace is read in one statement
// (`workspaceSelect`): their own source and their person's folder.
//
// `find`, `saveSource` and `capResolverSlots` join the transaction open in the call;
// `lowerResolverSlots` is one `updateMany` matching nothing while a session of the member is queued
// or running on a resolver it turns off: it reads `runs`.
@Injectable()
export class PrismaMemberSettingRepository extends MemberSettingRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: SettingMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  // Read in the transaction open in the call, when there is one: the projects read the source again
  // in the transaction that writes them.
  async find({ tenantId, memberId }: OwnerRef): Promise<WorkspaceSettings | null> {
    const row = await this.transactions.client().member.findFirst({
      where: { id: memberId, tenantId },
      select: workspaceSelect,
    });
    return row && this.mapper.toWorkspace(row);
  }

  async saveFolder(userId: string, update: WorkspaceUpdate): Promise<void> {
    const reposRoot = this.mapper.toWorkspaceData(update).reposRoot;
    await this.prisma.userSettings.upsert({
      where: { userId },
      create: { userId, reposRoot },
      update: { reposRoot },
    });
  }

  async reposRootOf(userId: string): Promise<string | null> {
    const row = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { reposRoot: true },
    });
    return row?.reposRoot ?? null;
  }

  async saveSource({ memberId }: OwnerRef, projectsSource: ProjectsSource): Promise<void> {
    await this.transactions.client().memberSettings.upsert({
      where: { memberId },
      create: { memberId, projectsSource },
      update: { projectsSource },
    });
  }

  async resolverSlotsOf({ memberId }: OwnerRef): Promise<number | null> {
    const row = await this.prisma.memberSettings.findUnique({
      where: { memberId },
      select: { resolverSlots: true },
    });
    return row?.resolverSlots ?? null;
  }

  async saveResolverSlots({ memberId }: OwnerRef, resolverSlots: number): Promise<void> {
    await this.prisma.memberSettings.upsert({
      where: { memberId },
      create: { memberId, resolverSlots },
      update: { resolverSlots },
    });
  }

  // The member's row is made first when they have none; then one statement lowers it, refused by the
  // same write when a session of theirs is queued or running on a resolver it turns off: one queued
  // before the write is never left on a resolver it turned off. A session queued from the number read
  // just before it may still land there, and waits for it like any other. The runs are read, never
  // written.
  async lowerResolverSlots(
    { memberId }: OwnerRef,
    { actorId, from, to }: ResolverSlotsChange,
  ): Promise<number> {
    await this.prisma.memberSettings.upsert({
      where: { memberId },
      create: { memberId },
      update: {},
    });
    const { count } = await this.prisma.memberSettings.updateMany({
      where: {
        memberId,
        member: {
          runs: {
            none: {
              actorId,
              slot: { gt: to, lte: from },
              status: { in: [...ACTIVE_RUN_STATUSES] },
            },
          },
        },
      },
      data: { resolverSlots: to },
    });
    return count;
  }

  async capResolverSlots({ tenantId }: TenantRef, maximum: number): Promise<void> {
    await this.transactions.client().memberSettings.updateMany({
      where: { member: { tenantId }, resolverSlots: { gt: maximum } },
      data: { resolverSlots: maximum },
    });
  }

  async mutesOf(userId: string): Promise<NotificationMutes | null> {
    const row = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: userMutesSelect,
    });
    return row && this.mapper.toMutes(row);
  }

  async isPaused(userId: string): Promise<boolean> {
    const paused = await this.prisma.userSettings.count({
      where: { userId, pausedAt: { not: null } },
    });
    return paused > 0;
  }

  async savePause(userId: string, pausedAt: Date | null): Promise<void> {
    await this.prisma.userSettings.upsert({
      where: { userId },
      create: { userId, pausedAt },
      update: { pausedAt },
    });
  }

  // One statement: the row made with the mutes, or its mutes replaced; a kind no person mutes is
  // refused by the column's CHECK, which the body's schema has refused before.
  async saveMutes(userId: string, { muted }: NotificationMutes): Promise<NotificationMutes> {
    const row = await this.prisma.userSettings.upsert({
      where: { userId },
      create: { userId, mutedNotifications: muted },
      update: { mutedNotifications: muted },
      select: userMutesSelect,
    });
    return this.mapper.toMutes(row);
  }
}
