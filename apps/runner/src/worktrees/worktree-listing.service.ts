import { Injectable } from '@nestjs/common';
import { basename } from 'node:path';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { ScannedRepository } from '../protocol/projects/projects.interface';
import { MAX_LISTED_WORKTREES } from '../protocol/worktrees/worktrees.constants';
import type { ListedWorktree, WorktreeLayout } from '../protocol/worktrees/worktrees.types';
import { listedWorktreeSchema } from '../protocol/worktrees/worktrees.validators';
import { CloneTurnsService } from '../projects/clone-turns.service';
import { RealPathUtils } from '../projects/utils/real-path.utils';
import { ServedClonesUtils } from '../projects/utils/served-clones.utils';
import { AutoResolverWorktreeStrategy } from './auto-resolver-worktree.strategy';
import { TicketWorktreeStrategy } from './ticket-worktree.strategy';
import { UNREAD_STATE, WORKTREES_LISTING_MAX_BYTES } from './worktrees.constants';
import { WorktreeGone, WorktreeSlotBusy } from './worktrees.errors';
import type {
  ListedWorktreeAt,
  WorktreeLayoutStrategy,
  WorktreePlace,
} from './worktrees.interface';

// The worktrees of the Runner, on its machine (D84): of every clone it serves
// (ServedClonesUtils), the tickets' repositories of each slot's folder (<repository>.tickets/slot-<n>/
// <ticket>, D86), those of the layout of the morning before the slots' folders
// (<repository>.tickets/<ticket>) — TicketWorktreeStrategy —, and the git worktrees of the clone in
// <repository>.auto-resolver, of the older layout — AutoResolverWorktreeStrategy. No other
// worktree of a clone is the Runner's: one the member made is neither listed nor deleted, and neither
// is a folder of those that is not a whole repository.
//
// Sessions write beside the clones (their sandbox, D86), so nothing there is taken on its word: every
// folder from the layout's folder down to what the Runner writes or deletes is a folder, never a link
// (RealPathUtils), checked in the clone's turn — which a session's tools take too — right before; git
// runs in a ticket's repository only after its configuration and hooks are written again, never in
// one of a slot's folder a session runs in now, never into a submodule, and in a git worktree of the
// clone only through the clone's own git data for it, never the `.git` file a session could have
// written. Each worktree is read in its own turn of its clone, so a session waits for one at most.
@Injectable()
export class WorktreeListingService {
  // What reads, checks and deletes a place, by its layout.
  private readonly layouts: Record<WorktreeLayout, WorktreeLayoutStrategy>;
  // Where the places of a clone are found, in the order they are listed.
  private readonly finders: readonly WorktreeLayoutStrategy[];

  constructor(
    private readonly clones: ServedClonesUtils,
    private readonly turns: CloneTurnsService,
    private readonly paths: RealPathUtils,
    tickets: TicketWorktreeStrategy,
    autoResolver: AutoResolverWorktreeStrategy,
  ) {
    this.layouts = { slot: tickets, tickets, auto_resolver: autoResolver };
    this.finders = [tickets, autoResolver];
  }

  // Every worktree of the Runner, the last changed first, at most MAX_LISTED_WORKTREES. busyOf: the
  // folders of the slots a session runs in now, asked when each worktree is read. Stopped by the signal.
  async listed(
    folder: string | null,
    busyOf: () => ReadonlySet<string>,
    signal: AbortSignal,
  ): Promise<ListedWorktreeAt[]> {
    const found: ListedWorktreeAt[] = [];
    for (const clone of await this.clones.clonesOf(folder)) {
      for (const place of await this.placesOf(clone, signal)) {
        signal.throwIfAborted();
        found.push(
          ...(await this.turns.inTurn(clone.path, () =>
            this.listedAt(clone, place, busyOf, signal),
          )),
        );
      }
    }
    return found
      .sort((a, b) => (b.listed.changedAt ?? '').localeCompare(a.listed.changedAt ?? ''))
      .slice(0, MAX_LISTED_WORKTREES);
  }

  // What of a listing is sent: each row the API reads (its schema), as many as fit in a body it takes.
  sendable(rows: readonly ListedWorktreeAt[]): ListedWorktree[] {
    const valid = rows
      .map((row) => listedWorktreeSchema.safeParse(row.listed))
      .flatMap((parsed) => (parsed.success ? [parsed.data] : []));
    const sizes = valid.map((row) => Buffer.byteLength(JSON.stringify(row)) + 1);
    const fit = sizes.findIndex(
      (_, index) =>
        sizes.slice(0, index + 1).reduce((sum, size) => sum + size, 0) >
        WORKTREES_LISTING_MAX_BYTES,
    );
    return valid.slice(0, fit === -1 ? valid.length : fit);
  }

  // Deletes a worktree of the listing, by its id, in its clone's turn: a ticket's repository whole
  // (its worktree, its git data), or a git worktree of the clone with its local branch — never the
  // code host's, nor the branch the clone's work starts from. Refused when the listing has none of that
  // id, it is no longer whole or something in its path is a link now, or a session runs in its slot's
  // folder — asked in the turn, right before it is deleted.
  async remove(
    listing: readonly ListedWorktreeAt[],
    id: string,
    busyOf: () => ReadonlySet<string>,
    signal: AbortSignal,
  ): Promise<void> {
    const { place } = assertFound(
      listing.find(({ listed }) => listed.id === id) ?? null,
      () => new WorktreeGone(),
    );
    const layout = this.layouts[place.layout];
    await this.turns.inTurn(place.clone, async () => {
      assertNoRefusal((await this.isBusy(place, busyOf)) ? new WorktreeSlotBusy(place.slot) : null);
      assertNoRefusal((await layout.isWhole(place)) ? null : new WorktreeGone());
      await layout.remove(place, signal);
    });
  }

  // A place as it is listed, read in its clone's turn: none when it is not a whole worktree of the
  // Runner now, or a part of its path cannot be read (the listing passes it over; its deletion
  // stops on it); its state unread when a session runs in its slot's folder, or git could not say.
  private async listedAt(
    clone: ScannedRepository,
    place: WorktreePlace,
    busyOf: () => ReadonlySet<string>,
    signal: AbortSignal,
  ): Promise<ListedWorktreeAt[]> {
    const layout = this.layouts[place.layout];
    if (!(await layout.isWhole(place).catch(() => false))) {
      return [];
    }
    const state = (await this.isBusy(place, busyOf))
      ? UNREAD_STATE.session
      : await layout.stateOf(place, signal).catch(() => UNREAD_STATE.git);
    return [
      {
        listed: {
          id: place.id,
          layout: place.layout,
          path: place.worktree,
          folder: basename(place.worktree),
          slot: place.slot,
          clone: clone.path,
          repository: clone.name,
          remoteUrl: clone.remoteUrl,
          ...state,
        },
        place,
      },
    ];
  }

  // The places of every layout beside a clone, each layout's after the one before.
  private async placesOf(clone: ScannedRepository, signal: AbortSignal): Promise<WorktreePlace[]> {
    const places: WorktreePlace[] = [];
    for (const finder of this.finders) {
      places.push(...(await finder.placesOf(clone, signal)));
    }
    return places;
  }

  // Whether a session runs in the place's slot's folder now: the same folder, however it is spelled.
  private async isBusy(
    { slotDir }: WorktreePlace,
    busyOf: () => ReadonlySet<string>,
  ): Promise<boolean> {
    const folders = slotDir === null ? [] : [slotDir, ...busyOf()];
    const [place, ...busy] = await Promise.all(
      folders.map((folder) => this.paths.identityOf(folder)),
    );
    return place !== undefined && place !== null && busy.includes(place);
  }
}
