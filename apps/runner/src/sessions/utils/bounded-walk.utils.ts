import { Injectable } from '@nestjs/common';
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileFailureSchema } from '../../common/common.validators';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { WALK_DEPTH, WALK_VANISHED_CODES } from '../sessions.constants';
import type { BoundedWalk, BoundedWalkFound, BoundedWalkInput } from '../sessions.interface';

// The one walk a session's start makes below some folders, bounded so that it ends on any disk: the
// entries a caller keeps — the files of NO_READ_NAMES below the home (NamedFilesUtils, D113), the
// links of the working folders (WorkingFolderLinksUtils) —, down to WALK_DEPTH folders, never
// in a folder of the caller's skipped names nor of its skipped paths, and never through a link
// to a folder: a link is an entry, kept or not, never looked in. A folder it cannot list is never
// hidden: it is returned beside what was kept, for the caller to refuse or pass over; only a
// folder that vanished meanwhile (WALK_VANISHED_CODES) is in neither.
@Injectable()
export class BoundedWalkUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // The paths of the entries kept below the roots, and of the folders it could not list, each once.
  async below({
    roots,
    skippedNames,
    skipped,
    keeps,
  }: BoundedWalkInput): Promise<BoundedWalkFound> {
    const walk: BoundedWalk = { skippedNames, skipped: new Set(skipped), keeps };
    const found = await Promise.all(
      Array.from(new Set(roots)).map((root) => this.within(root, 0, walk)),
    );
    const all = this.joined(found);
    return { kept: Array.from(new Set(all.kept)), unlisted: Array.from(new Set(all.unlisted)) };
  }

  private within(dir: string, depth: number, walk: BoundedWalk): Promise<BoundedWalkFound> {
    return readdir(dir, { withFileTypes: true }).then(
      (entries) => this.foundIn(dir, entries, depth, walk),
      // A rejection's reason, read at once by its schema.
      (failure: unknown) => this.unlistedOf(dir, fileFailureSchema.parse(failure).code),
    );
  }

  private async foundIn(
    dir: string,
    entries: readonly Dirent[],
    depth: number,
    walk: BoundedWalk,
  ): Promise<BoundedWalkFound> {
    const found = await Promise.all(
      entries.map((entry) => this.foundAt(join(dir, entry.name), entry, depth, walk)),
    );
    return this.joined(found);
  }

  // The entry itself when it is kept, and what is below it when it is a folder looked in.
  private async foundAt(
    path: string,
    entry: Dirent,
    depth: number,
    walk: BoundedWalk,
  ): Promise<BoundedWalkFound> {
    const below = this.isLookedIn(path, entry, depth, walk)
      ? await this.within(path, depth + 1, walk)
      : this.nothing();
    return {
      kept: this.optional.itemsWhen(walk.keeps(entry), [path]).concat(below.kept),
      unlisted: below.unlisted,
    };
  }

  // A folder it could not list: reported, unless it vanished meanwhile.
  private unlistedOf(dir: string, code: string): BoundedWalkFound {
    return {
      kept: [],
      unlisted: this.optional.itemsWhen(!WALK_VANISHED_CODES.includes(code), [dir]),
    };
  }

  // A folder, not a link to one, within the bound and skipped neither by name nor by path.
  private isLookedIn(path: string, entry: Dirent, depth: number, walk: BoundedWalk): boolean {
    return (
      entry.isDirectory() &&
      depth < WALK_DEPTH &&
      !walk.skippedNames.includes(entry.name) &&
      !walk.skipped.has(path)
    );
  }

  private joined(found: readonly BoundedWalkFound[]): BoundedWalkFound {
    return {
      kept: found.flatMap((one) => one.kept),
      unlisted: found.flatMap((one) => one.unlisted),
    };
  }

  private nothing(): BoundedWalkFound {
    return { kept: [], unlisted: [] };
  }
}
