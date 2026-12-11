import { Injectable } from '@nestjs/common';
import { realpath, stat } from 'node:fs/promises';
import { basename, matchesGlob, sep } from 'node:path';
import type { DomainError } from '../../common/domain-error';
import { FileFailureUtils } from '../../common/utils/file-failure.utils';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import type { FileDenial } from '../../harnesses/harnesses.interface';
import type { FileDenialScope } from '../../harnesses/harnesses.types';
import {
  ANY_LINK_NAME,
  LINK_ALLOWANCES,
  LINK_NOWHERE_CODES,
  WORKING_FOLDER_SKIPPED,
} from '../sessions.constants';
import {
  AllowedLinkInCache,
  LinkToOutsideFolder,
  LinkToUnreadFile,
  UnlistedWorkingFolder,
} from '../sessions.errors';
import type {
  LinkAllowed,
  LinkLanding,
  UnreadRow,
  WorkingFolderLinksInput,
} from '../sessions.interface';
import { BoundedWalkUtils } from './bounded-walk.utils';

// The links of a session's working folders that reach what it may never read (D176): Claude Code
// matches a CLAUDE.md's `@import` against `claudeMdExcludes` by the path as written, then follows a
// link — on 2.1.280, `@docs/setup.md`, a link to the clone's `.env`, loads the secret, and
// `@shared/creds.json` through `shared → config/` a local secret. Before the session starts, every
// link below its working folders — its clones, its worktrees or its plan's folder, tracked or not —
// is found by the bounded walk (BoundedWalkUtils: WALK_DEPTH folders down, never in
// WORKING_FOLDER_SKIPPED — `node_modules` and `.git` only, an agent naming the other folders —,
// never through a link to a folder) and resolved. The session is refused by the first rule that
// does not hold:
// - every folder was listed: one the walk cannot list (`chmod 111`) may hide a link, and the
//   check never passes it over in silence; one that vanished meanwhile is no folder;
// - no link's real path lands on a row of its table it may not read — a name (`.env` and its variants,
//   blind to case) in any of its segments, or a path it is within — nor holds a path it may not
//   read, a link to a folder reaching every file below it;
// - no link lands on a folder outside the working folders, whatever it holds: the links in it
//   are never walked — `shared → ~/.cache/yarn` holding `c → ~/.aws/credentials`, `shared → /proc/self`
//   on Linux. A link to a file outside them passes, read by the rows above; so does a build tool's
//   link landing in its own folders (LINK_ALLOWANCES: Bazel's `bazel-*`, nix's `result`), and a link
//   landing in a folder the machine's settings allow — unless it lands in a cache a session
//   writes, where an agent could leave a link of its own.
// A link that resolves nowhere (dangling, a loop: LINK_NOWHERE_CODES) reaches nothing, and is passed
// over: the walk runs again before every session. One whose target it may not read refuses the
// session, never passed over in silence (the silent-catch rule).
@Injectable()
export class WorkingFolderLinksUtils {
  // How a row's target is resolved: a path as written and as the disk resolves it (`/var` is
  // `/private/var` on macOS); a name is a glob, resolved by nothing.
  private readonly targetsOf: Record<FileDenialScope, (target: string) => Promise<string[]>> = {
    path: (target) =>
      realpath(target).then(
        (real) => [target, real],
        () => [target],
      ),
    name: (target) => Promise.resolve([target]),
  };

  // Whether a real path reaches a row's target, by the row's scope: a path it is within, or one it
  // holds; a name in any of its segments — a name's row holds what is below a folder of that
  // name too, and an import through a folder's link still ends in the name as written.
  private readonly reaches: Record<FileDenialScope, (target: string, real: string) => boolean> = {
    path: (target, real) => this.paths.isWithin(target, real) || this.paths.isWithin(real, target),
    name: (target, real) => real.split(sep).some((segment) => matchesGlob(segment, target)),
  };

  constructor(
    private readonly walk: BoundedWalkUtils,
    private readonly paths: PathContainmentUtils,
    private readonly failures: FileFailureUtils,
  ) {}

  // The refusal of the first folder of the working folders the walk could not list, else of the first
  // link that reaches a row the session may not read, else of the first link to a folder outside the
  // working folders that no allowance lets be, else of the first that one does but that lands in a
  // cache a session writes; null: none.
  async refusalOf({
    roots,
    denials,
    owner,
    machineLinkAllow,
    writableCaches,
  }: WorkingFolderLinksInput): Promise<DomainError | null> {
    const found = await this.walk.below({
      roots,
      skippedNames: WORKING_FOLDER_SKIPPED,
      skipped: [],
      keeps: (entry) => entry.isSymbolicLink(),
    });
    const [rows, inside, caches, allowed, landed] = await Promise.all([
      this.unreadRowsOf(denials),
      Promise.all(roots.map((root) => this.targetsOf.path(root))),
      Promise.all(writableCaches.map((cache) => this.targetsOf.path(cache))),
      this.allowedOf(
        LINK_ALLOWANCES.map((allowance) => ({
          names: allowance.names,
          roots: allowance.rootsOf(owner),
        })).concat({ names: ANY_LINK_NAME, roots: Array.from(machineLinkAllow) }),
      ),
      Promise.all(found.kept.map((link) => this.landingsOf(link))),
    ]);
    const landings = landed.flat();
    const outside = landings.filter((landing) => this.isOutside(landing, inside.flat()));
    const unlisted: DomainError[] = found.unlisted.map(
      (folder) => new UnlistedWorkingFolder(folder),
    );
    return (
      unlisted
        .concat(
          landings
            .filter((landing) => this.isUnread(landing, rows))
            .map((landing) => new LinkToUnreadFile(landing.link)),
          outside
            .filter((landing) => !this.isAllowed(landing, allowed))
            .map((landing) => new LinkToOutsideFolder(landing.link)),
          outside
            .filter(
              (landing) =>
                this.isAllowed(landing, allowed) && this.isInCache(landing, caches.flat()),
            )
            .map((landing) => new AllowedLinkInCache(landing.link)),
        )
        .at(0) ?? null
    );
  }

  private unreadRowsOf(denials: readonly FileDenial[]): Promise<UnreadRow[]> {
    return Promise.all(
      denials
        .filter((denial) => denial.access === 'read')
        .map(async (denial) => ({
          scope: denial.scope,
          targets: await this.targetsOf[denial.scope](denial.target),
        })),
    );
  }

  // The real path a link lands on, and whether it is a folder; none when it resolves nowhere, the
  // failure thrown when it cannot be read.
  private landingsOf(link: string): Promise<LinkLanding[]> {
    return Promise.all([realpath(link), stat(link)]).then(
      ([real, stats]) => [{ link, real, isFolder: stats.isDirectory() }],
      (failure: unknown) => this.failures.absentOr<LinkLanding[]>(failure, [], LINK_NOWHERE_CODES),
    );
  }

  // A link to a folder outside every working folder: an import through it reaches whatever
  // that folder holds, its own links and `/proc/self/root` included, which no walk of the working
  // folders sees. A link to a file outside them is read by the rows alone.
  private isOutside(landing: LinkLanding, inside: readonly string[]): boolean {
    return landing.isFolder && !inside.some((folder) => this.paths.isWithin(folder, landing.real));
  }

  private isAllowed(landing: LinkLanding, allowed: readonly LinkAllowed[]): boolean {
    return allowed.some((allowance) => this.isAllowedBy(landing, allowance));
  }

  // A link an allowance lets be that lands in a cache a confined session writes: an agent could
  // leave there a link to any file, which an import through it would follow — the allowance does
  // not count.
  private isInCache({ real }: LinkLanding, caches: readonly string[]): boolean {
    return caches.some((cache) => this.paths.isWithin(cache, real));
  }

  // A link of an allowance's name that lands in one of its folders: a `bazel-x` landing
  // anywhere else is not.
  private isAllowedBy({ link, real }: LinkLanding, { names, roots }: LinkAllowed): boolean {
    return (
      names.some((name) => matchesGlob(basename(link), name)) &&
      roots.some((root) => this.paths.isWithin(root, real))
    );
  }

  // The allowances, their folders as written and as the disk resolves them.
  private allowedOf(allowances: readonly LinkAllowed[]): Promise<LinkAllowed[]> {
    return Promise.all(
      allowances.map(async (allowance) => ({
        names: allowance.names,
        roots: (await Promise.all(allowance.roots.map((root) => this.targetsOf.path(root)))).flat(),
      })),
    );
  }

  private isUnread({ real }: LinkLanding, rows: readonly UnreadRow[]): boolean {
    return rows.some((row) => row.targets.some((target) => this.reaches[row.scope](target, real)));
  }
}
