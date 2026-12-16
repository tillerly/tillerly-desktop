import type { OfferedAction, TrayIcon } from '@desktop/app/runner-app.types';
import type { ButtonProps } from './settings.types';

// The state bar of Settings of this machine: its dot by the tray's mark, and the look of each of
// its buttons, the Runner's actions and Tillerly Desktop's update.
//
// The state bar's dot, by the tray's mark: green online, hollow while it connects, grey once
// stopped, red for a problem.
export const DOT: Readonly<Record<TrayIcon, string>> = {
  online: 'bg-success',
  connecting: 'border-2 border-text-3',
  stopped: 'bg-text-3',
  problem: 'bg-destructive-mark',
};

// Its buttons: Stop or Start, the primary action, then Restart; Try again and Show the logs once this
// machine failed (D205); and Tillerly Desktop's update — Download, Try again, or Restart to update.
export const ACTION_VARIANT: Readonly<Record<OfferedAction, ButtonProps['variant']>> = {
  start: 'default',
  stop: 'default',
  restart: 'outline',
  try_again: 'default',
  show_logs: 'outline',
  download_update: 'outline',
  retry_update: 'outline',
  restart_to_update: 'default',
};
