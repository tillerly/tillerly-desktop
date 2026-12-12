import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { NotificationMutes } from '@tillerly/runner/protocol/notifications/notifications.types';
import { mutableNotificationKindSchema } from '@tillerly/runner/protocol/notifications/notifications.validators';
import type { UserMutesRow, WorkspaceRow } from './prisma/prisma-setting.types';
import { DEFAULT_MUTED_NOTIFICATIONS, DEFAULT_PROJECTS_SOURCE } from './settings.constants';
import type { WorkspaceData } from './settings.interface';
import type { WorkspaceUpdate, WorkspaceSettings } from './settings.types';
import { projectsSourceSchema } from '@tillerly/runner/protocol/settings/settings.validators';

// A member's settings between their rows and what the settings module answers: the selects of their
// workspace and of their person's notification mutes, and SettingMapper, which reads them with
// their defaults and writes the folder.
//
// A member's workspace (D45, D179): their tenant's choice of where their projects come from, and their
// person's folder, the machine's — one statement.
export const workspaceSelect = {
  settings: { select: { projectsSource: true } },
  user: { select: { id: true, settings: { select: { reposRoot: true } } } },
} satisfies Prisma.MemberSelect;

export const userMutesSelect = {
  mutedNotifications: true,
} satisfies Prisma.UserSettingsSelect;

@Injectable()
export class SettingMapper {
  // The column's CHECK holds the source; a value it let through reads as the default. A member or a
  // person who never wrote theirs has the defaults.
  toWorkspace(row: WorkspaceRow): WorkspaceSettings {
    return {
      reposRoot: row.user.settings?.reposRoot ?? null,
      projectsSource: projectsSourceSchema
        .catch(DEFAULT_PROJECTS_SOURCE)
        .parse(row.settings?.projectsSource ?? DEFAULT_PROJECTS_SOURCE),
    };
  }

  // A member who never wrote any settings.
  noWorkspace(): WorkspaceSettings {
    return { reposRoot: null, projectsSource: DEFAULT_PROJECTS_SOURCE };
  }

  // The person's notification mutes (D161, D179): the column's CHECK holds the kinds; one it let
  // through is dropped, never told as muted.
  toMutes(row: UserMutesRow): NotificationMutes {
    return {
      muted: row.mutedNotifications.flatMap(
        (kind) => mutableNotificationKindSchema.safeParse(kind).data ?? [],
      ),
    };
  }

  // A person with no row: the default mutes.
  noMutes(): NotificationMutes {
    return { muted: Array.from(DEFAULT_MUTED_NOTIFICATIONS) };
  }

  // Only the fields the update carries are written; an empty folder means "not set".
  toWorkspaceData({ reposRoot }: WorkspaceUpdate): WorkspaceData {
    return reposRoot === undefined ? {} : { reposRoot: reposRoot || null };
  }
}
