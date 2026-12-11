import { Injectable } from '@nestjs/common';
import { basename, dirname, join } from 'node:path';
import { MAX_SLOT_FOLDER } from '../../protocol/worktrees/worktrees.constants';
import {
  AUTO_RESOLVER_SUFFIX,
  SLOT_FOLDER,
  TICKET_GIT_DATA_FOLDER,
  PARTIAL_FOLDER,
  TICKET_SLOT_FOLDER_PREFIX,
  TICKETS_SUFFIX,
} from '../projects.constants';
import type { TicketRepositoryFolders } from '../projects.interface';

// Where the worktrees of a clone are, beside it (D86): <clone>.tickets, each slot's folder
// <clone>.tickets/slot-<n> in it, and <clone>.auto-resolver of the layout before; in a folder of
// tickets' repositories, where each one's git data and the folder it is made in are. Named after the
// clone's folder, never its project's name: the checkout makes them, the listing and the sandbox of the
// other sessions find them, by this one rule.
@Injectable()
export class WorktreeFoldersUtils {
  private readonly suffixes = [TICKETS_SUFFIX, AUTO_RESOLVER_SUFFIX] as const;

  ticketsDirOf(clone: string): string {
    return this.besideOf(clone, TICKETS_SUFFIX);
  }

  autoResolverDirOf(clone: string): string {
    return this.besideOf(clone, AUTO_RESOLVER_SUFFIX);
  }

  slotDirOf(clone: string, slot: number): string {
    return join(this.ticketsDirOf(clone), `${TICKET_SLOT_FOLDER_PREFIX}${slot}`);
  }

  // The slot a folder of <clone>.tickets is the folder of, by its name: none when it is no slot's — a
  // ticket's repository of the layout before the slots' folders.
  slotOf(folder: string): number | null {
    const slot = Number(SLOT_FOLDER.exec(basename(folder))?.[1] ?? Number.NaN);
    return slot <= MAX_SLOT_FOLDER ? slot : null;
  }

  // The folders of a folder of tickets' repositories that hold their git data and the ones being made,
  // made before a session starts: the session's sandbox denies them.
  ticketDataDirsOf(dir: string): string[] {
    return [join(dir, TICKET_GIT_DATA_FOLDER), join(dir, PARTIAL_FOLDER)];
  }

  // Where the git data of a ticket's repository is, and the folder it is made in: beside its worktree,
  // <dir>/.git-data/<folder> and <dir>/.partial/<folder>.
  ticketRepositoryOf(worktree: string): TicketRepositoryFolders {
    const [gitData, partial] = this.ticketDataDirsOf(dirname(worktree)).map((dir) =>
      join(dir, basename(worktree)),
    );
    return { gitData, partial };
  }

  // Every folder of worktrees beside a clone, there or not.
  allOf(clone: string): string[] {
    return this.suffixes.map((suffix) => this.besideOf(clone, suffix));
  }

  isWorktreeFolder(path: string): boolean {
    return this.suffixes.some((suffix) => path.endsWith(suffix));
  }

  private besideOf(clone: string, suffix: string): string {
    return join(dirname(clone), `${basename(clone)}${suffix}`);
  }
}
