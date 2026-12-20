import { Injectable } from '@nestjs/common';
import { isAbsolute } from 'node:path';
import type { LogsKind } from '../runner-app.types';

// The logs of what runs the sessions, as the service's report names them: a file's path where the system
// keeps them in one (launchd's, absolute), else the command that reads them (systemd's journal,
// `journalctl --user -u <unit>`); and what the system said when it did not open them.
@Injectable()
export class MachineLogsUtils {
  kindOf(logs: string): LogsKind {
    return isAbsolute(logs) ? 'file' : 'command';
  }

  // The logs when they are of this kind — the file the system opens, the command that reads them —, none
  // when they are of the other kind or not there yet.
  ofKind(logs: string | null, kind: LogsKind): string | null {
    return logs !== null && this.kindOf(logs) === kind ? logs : null;
  }

  // What Electron's `shell.openPath` answered, as a failure: an empty text is the file opened.
  notOpenedOf(said: string): string | null {
    return said === '' ? null : said;
  }
}
