import type { NotificationMutes } from '@tillerly/contracts/notifications/notifications.types';

// The member's notification mutes, as their control plane keeps them (D161): read, and replaced
// whole, with the Runner's token — the same on each of their machines.
export abstract class NotificationMutesStore {
  abstract read(): Promise<NotificationMutes>;
  abstract save(mutes: NotificationMutes): Promise<NotificationMutes>;
}
