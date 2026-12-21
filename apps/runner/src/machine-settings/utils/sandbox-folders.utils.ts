import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import type { DomainError } from '../../common/domain-error';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import {
  HOME_CREDENTIAL_FILES,
  HOME_GIT_CONFIG,
  HOME_NO_READ,
  HOME_SECRET_DIRS,
} from '../../sessions/sessions.constants';
import {
  CacheFolderHoldsHome,
  CacheFolderProtected,
  FolderNeverReadAlready,
  LinkIntoNeverRead,
} from '../machine-settings.errors';
import type { ProtectedPlaces } from '../machine-settings.interface';
import { FileSystemPlaceUtils } from './file-system-place.utils';

// Whether a folder may be added to a list of the sandbox (D176, D227), each place compared as the file
// system opens it (FileSystemPlaceUtils), so that `~/.`, `~/x/..`, a case or a link are the place they
// name. A confined session's sandbox denies what it never writes and never reads whatever the machine's
// settings add (RunSandboxUtils' rules, whose denials win over a writable folder): a folder of code is
// never the home nor one holding it, nor inside what is denied; a folder never read or a link's
// destination is never one already denied reading.
@Injectable()
export class SandboxFoldersUtils {
  constructor(
    private readonly paths: PathContainmentUtils,
    private readonly places: FileSystemPlaceUtils,
  ) {}

  // A folder of code: never the home, `/` nor what holds the home — every session would change what
  // starts at the next login and the programs kept in the home —; never inside what no session writes.
  // One inside the home that holds a denied place may be added: the rest of it is opened, and what it
  // holds stays closed. Checked when it is written, never at a session's start (runner, Against the
  // standards).
  async cacheRefusalOf(folder: string, places: ProtectedPlaces): Promise<DomainError | null> {
    const [holdsHome, closed] = await Promise.all([
      this.holds(folder, [places.home]),
      this.isInside(folder, this.neverWritten(places)),
    ]);
    const rows = [
      { refuses: holdsHome, error: () => new CacheFolderHoldsHome(folder) },
      { refuses: closed, error: () => new CacheFolderProtected(folder) },
    ];
    return rows.find(({ refuses }) => refuses)?.error() ?? null;
  }

  // A folder never read: none that the sandbox keeps from every session already.
  async noReadRefusalOf(folder: string, places: ProtectedPlaces): Promise<DomainError | null> {
    const denied = await this.isInside(folder, this.neverRead(places));
    return denied ? new FolderNeverReadAlready(folder) : null;
  }

  // A link's destination: none a session never reads, Tillerly's or the machine's.
  async linkRefusalOf(folder: string, places: ProtectedPlaces): Promise<DomainError | null> {
    const denied = await this.isInside(folder, this.neverRead(places).concat(places.noRead));
    return denied ? new LinkIntoNeverRead(folder) : null;
  }

  // What every confined session is denied reading, whatever the settings add.
  private neverRead({ home, dataDir }: ProtectedPlaces): string[] {
    return [dataDir].concat(
      [HOME_SECRET_DIRS, HOME_CREDENTIAL_FILES, HOME_NO_READ]
        .flat()
        .map((path) => join(home, path)),
    );
  }

  // What every confined session is denied writing: what it never reads, git's configuration, and the
  // folders the settings deny reading.
  private neverWritten(places: ProtectedPlaces): string[] {
    return this.neverRead(places).concat(
      HOME_GIT_CONFIG.map((path) => join(places.home, path)),
      places.noRead,
    );
  }

  // Whether the folder is one of the places or below one.
  private async isInside(folder: string, closed: readonly string[]): Promise<boolean> {
    const [place, outer] = await Promise.all([this.places.placeOf(folder), this.placesOf(closed)]);
    return outer.some((each) => this.paths.isWithin(each, place));
  }

  // Whether the folder is one of the places or above one.
  private async holds(folder: string, inner: readonly string[]): Promise<boolean> {
    const [place, held] = await Promise.all([this.places.placeOf(folder), this.placesOf(inner)]);
    return held.some((each) => this.paths.isWithin(place, each));
  }

  private placesOf(paths: readonly string[]): Promise<string[]> {
    return Promise.all(paths.map((path) => this.places.placeOf(path)));
  }
}
