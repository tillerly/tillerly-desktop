import type { Observable } from 'rxjs';
import type { UpdaterEvent } from '../runner-app.types';

// What updates Tillerly Desktop (D171): electron-updater on the application's feed — GitHub's
// Releases of tillerly/tillerly-desktop, or a feed of the tests' (--update-feed) —, behind a port so that
// what the application decides is tested without it. Nothing downloads until asked, nothing
// installs until a restart is.
export abstract class AppUpdater {
  // What it tells: a newer version, none, the share downloaded, downloaded, a download that failed.
  abstract readonly events: Observable<UpdaterEvent>;

  // Asks the feed whether a newer version is there.
  abstract check(): Promise<void>;

  // Downloads the newer version, its signature checked on macOS, its sha512 on Linux.
  abstract download(): Promise<void>;

  // Quits, installs the version downloaded, and starts the application again, new.
  abstract install(): void;
}
