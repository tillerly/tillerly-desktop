import { CircleAlertIcon, InfoIcon, TriangleAlertIcon, type LucideIcon } from 'lucide-react';

// The levels of a Notice — error, warning, information — with the icon and the variant of each.
export type NoticeLevel = 'error' | 'warning' | 'info';

// Each level's shape, in the notice's ink: red is the error's alone (D139), so a warning and an
// information are told apart by their icon, not by a colour.
export const NOTICE_ICON: Record<NoticeLevel, LucideIcon> = {
  error: CircleAlertIcon,
  warning: TriangleAlertIcon,
  info: InfoIcon,
};

export const NOTICE_VARIANT: Record<NoticeLevel, 'destructive' | 'default'> = {
  error: 'destructive',
  warning: 'default',
  info: 'default',
};
