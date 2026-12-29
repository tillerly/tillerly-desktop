import { Inject, Injectable } from '@nestjs/common';
import { join, relative } from 'node:path';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { Checkout } from '../checkout.port';
import { PARTIAL_FOLDER } from '../projects.constants';
import { ProjectNotCloned } from '../projects.errors';
import type { CheckoutProject } from '../../protocol/projects/projects.interface';
import type { ClonePlace, ReadyClone, WorkingArea } from '../projects.interface';
import type { CheckoutKind, CheckoutRequestOf } from '../../protocol/projects/projects.types';
import { CheckoutLayoutUtils } from '../utils/checkout-layout.utils';
import { CloneTurnsService } from '../clone-turns.service';
import { GitUtils } from '../utils/git.utils';
import { GitRemoteUtils } from '../utils/git-remote.utils';
import { LocalSecretsUtils } from '../utils/local-secrets.utils';
import { ManagedCloneUtils } from '../utils/managed-clone.utils';
import { RealPathUtils } from '../utils/real-path.utils';

// The checkout of a member whose projects come from the code host (D83): the Runner's own clone of
// each, at <clonesDir>/<host>/<owner>/<repository>, cloned the first time and fetched before every
// session, with the SSH key its code host account names, else the machine's git login. Its working
// tree follows the project's base branch whenever no session of this Runner reads it — a triage, a
// planner —; while one does, it is only fetched. A resolver works in its
// worktrees, which start from what was fetched either way, so it never keeps the tree where it is.
// The clone, the fetch and the move of one clone take turns (CloneTurnsService): they share its .git. A
// clone that cannot be made refuses the session; a fetch that fails lets it work on the last one, and
// says so in its log. It never deletes a clone.
@Injectable()
export class CloneCheckout extends Checkout {
  // Whether the sessions of each kind read the working tree of their clones.
  private readonly readsTree: Record<CheckoutKind, boolean> = {
    repository: true,
    worktrees: false,
    plan: true,
  };

  // How many sessions read each clone's working tree now, by its path: it moves when none does. The
  // Runner's sessions end with its process, and so does what it counts.
  private readonly readers = new Map<string, number>();
  // The clones each area counted, until it is released: an area lets go of what it holds, once.
  private readonly held = new WeakMap<WorkingArea, string[]>();

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly git: ManagedCloneUtils,
    private readonly remotes: GitRemoteUtils,
    private readonly layout: CheckoutLayoutUtils,
    private readonly secrets: LocalSecretsUtils,
    private readonly turns: CloneTurnsService,
    private readonly gitUtils: GitUtils,
    private readonly paths: RealPathUtils,
  ) {
    super();
  }

  // Each clone of the request ready, and counted while the session reads its tree. When anything of
  // it fails — a clone that cannot be made — the clones it counted are counted no more.
  async resolve<K extends CheckoutKind>(
    request: CheckoutRequestOf<K>,
    signal: AbortSignal,
  ): Promise<WorkingArea> {
    const reads = this.readsTree[request.kind];
    const pending: Promise<ReadyClone>[] = [];
    return this.layout
      .areaOf(request, async (project) => {
        const ready = this.ready(project, reads, signal);
        pending.push(ready);
        return (await ready).path;
      })
      .then(async ({ area, clones }) => {
        const ready = await Promise.all(pending);
        const secrets = await Promise.all(clones.map((clone) => this.secrets.of(clone)));
        const resolved: WorkingArea = {
          cwd: area.cwd,
          addDirs: area.addDirs,
          ensureDirs: area.ensureDirs,
          writable: area.writable,
          repoPath: area.repoPath,
          paths: area.paths,
          tickets: area.tickets,
          otherSlotsTickets: area.otherSlotsTickets,
          clones,
          localSecrets: secrets.flat(),
          notices: ready.flatMap(({ notices }) => notices),
        };
        this.held.set(resolved, this.countedOf(ready, reads));
        return resolved;
      })
      .catch(async (error: unknown) => {
        const settled = await Promise.allSettled(pending);
        const made = settled.flatMap((clone) =>
          clone.status === 'fulfilled' ? [clone.value] : [],
        );
        this.countedOf(made, reads).forEach((path) => this.leave(path));
        throw error;
      });
  }

  release(area: WorkingArea): void {
    (this.held.get(area) ?? []).forEach((path) => this.leave(path));
    this.held.delete(area);
  }

  // The project's clone, cloned or fetched, its working tree moved when nobody reads it, then counted
  // when the session reads it: in its clone's turn, so that two sessions starting at once never both
  // clone it, nor move it under the other.
  private async ready(
    project: CheckoutProject,
    reads: boolean,
    signal: AbortSignal,
  ): Promise<ReadyClone> {
    const cloneUrl = assertFound(
      project.cloneUrl,
      () =>
        new ProjectNotCloned(
          project.name,
          'its code host gives no URL this machine may clone it from',
        ),
    );
    const place = this.placeOf(project, cloneUrl);
    return this.turns.inTurn(place.path, async () => {
      const fetched = await this.fetchedOrCloned(project, cloneUrl, place, signal);
      const notices = fetched.concat(await this.followedUnlessRead(project, place.path, signal));
      this.readers.set(place.path, (this.readers.get(place.path) ?? 0) + (reads ? 1 : 0));
      return { path: place.path, notices };
    });
  }

  // Where the clone of that URL goes: its host/path inside the clones folder — never above it, nor in
  // a folder whose name starts with a dot, as the one clones are made in does.
  private placeOf(project: CheckoutProject, cloneUrl: string): ClonePlace {
    const identity = assertFound(
      this.remotes.identityOf(cloneUrl),
      () => new ProjectNotCloned(project.name, `${cloneUrl} names no repository of a host`),
    );
    const path = join(this.config.clonesDir, identity);
    const inside = relative(this.config.clonesDir, path);
    assertNoRefusal(
      this.paths.isBelow(this.config.clonesDir, path) && !inside.startsWith('.')
        ? null
        : new ProjectNotCloned(project.name, `${cloneUrl} names no repository of a host`),
    );
    return {
      path: join(this.config.clonesDir, inside),
      partial: join(this.config.clonesDir, PARTIAL_FOLDER, inside),
    };
  }

  // The clones of these that the session counted: none when it does not read their trees.
  private countedOf(ready: readonly ReadyClone[], reads: boolean): string[] {
    return reads ? ready.map(({ path }) => path) : [];
  }

  // The clone fetched when it is there, cloned when it is not.
  private async fetchedOrCloned(
    project: CheckoutProject,
    cloneUrl: string,
    place: ClonePlace,
    signal: AbortSignal,
  ): Promise<string[]> {
    return (await this.git.exists(place.path))
      ? this.fetched(project, place.path, signal)
      : this.cloned(project, cloneUrl, place, signal);
  }

  // Its working tree moved when no session reads it; left as it is under a reader.
  private async followedUnlessRead(
    project: CheckoutProject,
    path: string,
    signal: AbortSignal,
  ): Promise<string[]> {
    return this.isRead(path) ? [] : this.followed(project, path, signal);
  }

  private async cloned(
    project: CheckoutProject,
    cloneUrl: string,
    place: ClonePlace,
    signal: AbortSignal,
  ): Promise<string[]> {
    const cloned = await this.git.clone(cloneUrl, place, project.sshKeyPath, signal);
    assertNoRefusal(
      cloned.code === 0 ? null : new ProjectNotCloned(project.name, this.gitUtils.reasonOf(cloned)),
    );
    return [];
  }

  private async fetched(
    project: CheckoutProject,
    path: string,
    signal: AbortSignal,
  ): Promise<string[]> {
    const fetched = await this.git.fetch(path, project.sshKeyPath, signal);
    return fetched.code === 0
      ? []
      : [
          `The fetch of ${project.name} failed (${this.gitUtils.reasonOf(fetched)}): this session works on what was fetched before`,
        ];
  }

  private async followed(
    project: CheckoutProject,
    path: string,
    signal: AbortSignal,
  ): Promise<string[]> {
    const moved = await this.git.follow(path, project.baseBranch, project.sshKeyPath, signal);
    return moved.code === 0
      ? []
      : [
          `${project.name} could not be moved to ${project.baseBranch ?? 'its default branch'} (${this.gitUtils.reasonOf(moved)}): this session reads it as it was`,
        ];
  }

  private isRead(path: string): boolean {
    return (this.readers.get(path) ?? 0) > 0;
  }

  // A session no longer reads the clone's working tree.
  private leave(path: string): void {
    this.readers.set(path, (this.readers.get(path) ?? 0) - 1);
  }
}
