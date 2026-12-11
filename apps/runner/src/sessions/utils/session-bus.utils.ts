import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { RUNTIME_DIR_ROOT, SESSION_BUS_NAMES } from '../sessions.constants';
import type { SessionBusFacts } from '../sessions.interface';

// What of the user's session a confined session never reads, by platform. On Linux, the D-Bus
// session bus's socket and gnome-keyring's folder, in the user's runtime folder — $XDG_RUNTIME_DIR, and
// /run/user/<uid>, where a process finds the bus with no variable: the Secret Service answers on that
// bus, and with the keychain unlocked any process of the user reads every item through it, the API's
// secrets among them. macOS's keychain asks the person when a binary that did not make an item reads
// it, so there is no bus to deny there — though Tillerly's own binary, which made the items and runs
// as Node, is not denied to a session (security.md). Whether the harness's sandbox holds a socket's
// denial is tried on a Linux machine before a Linux release (runner.md).
@Injectable()
export class SessionBusUtils {
  private readonly byPlatform: Partial<
    Record<NodeJS.Platform, (facts: SessionBusFacts) => string[]>
  > = {
    linux: (facts) => this.linuxPathsOf(facts),
  };

  pathsOf(facts: SessionBusFacts): string[] {
    return this.byPlatform[facts.platform]?.(facts) ?? [];
  }

  private linuxPathsOf(facts: SessionBusFacts): string[] {
    const folders = new Set(
      [join(RUNTIME_DIR_ROOT, String(facts.uid))].concat(facts.runtimeDir ?? []),
    );
    return Array.from(folders).flatMap((folder) =>
      SESSION_BUS_NAMES.map((name) => join(folder, name)),
    );
  }
}
