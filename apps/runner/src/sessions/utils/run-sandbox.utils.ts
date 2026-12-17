import { Injectable } from '@nestjs/common';
import { dirname, join } from 'node:path';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import { CaselessGlobUtils } from './caseless-glob.utils';
import type { FileDenial, HarnessSandbox } from '../../harnesses/harnesses.interface';
import type { FileDenialAccess, FileDenialScope } from '../../harnesses/harnesses.types';
import type {
  AgentPolicy,
  FileAccess,
  GitAccessKind,
  ShellAccess,
} from '../../protocol/harnesses/harnesses.types';
import { TICKET_GIT_PROTECTED } from '../../projects/projects.constants';
import type { DomainError } from '../../common/domain-error';
import { ProtectedFolderAdded } from '../sessions.errors';
import type { AddDirsInput, SandboxPlace } from '../sessions.interface';
import {
  ALL_HOSTS,
  CLONE_ADD_DIR_GUARDS,
  HOME_CREDENTIAL_FILES,
  HOME_GIT_CONFIG,
  HOME_NO_READ,
  HOME_SECRET_DIRS,
  NO_READ_NAMES,
  NO_WRITE_NAMES,
  SESSION_CACHES,
} from '../sessions.constants';
import type { SandboxMode } from '../../protocol/sandbox/sandbox.types';

// The confinement of a session on the Runner's machine (D176), by what its policy lets it do. Its
// rules are one table, the denials: what it never writes and never reads, which its harness writes
// both as its sandbox's rules and as its permissions — Claude Code's sandbox confines Bash only,
// its file tools only its permissions:
// - a confined shell runs the repository's own checks, whatever its language and its tools, and its
//   git (D86): its commands write its worktrees, its run's TMPDIR and the tools' caches (SESSION_CACHES
//   and the machine's), nothing else of the home; never the service's data directory, the SSH keys,
//   git's configuration, the clones it works from, any `.git`, the configuration, hooks and
//   `commondir` of its tickets' repositories — by their literal paths, so that the folder holding them
//   is neither renamed nor replaced —, the folder they are made in, the tickets of
//   its project's other slots, nor any folder of the Runner's worktrees but its slot's (D90); they
//   reach what the Runner's proxy lets through: the public registries and the member's destinations
//   (D202), never the code host's (D87);
// - a session whose only commands read git's history (the planner, D88) writes nothing and reaches no
//   host, and runs only what its rules allow;
// - a session that runs no command has no sandbox, and its rules hold its file tools all the same.
// None reads the data directory, the SSH keys, the folders of credentials (HOME_NO_READ and the
// machine's), the local secrets of its clones, any `.env` (D113), nor the files a git login keeps its
// credentials in; a confined one writes no `.git`. A `.env` and a `.git` are denied by their names,
// and by their paths too where the sandbox does not read the names (NamedFilesUtils).
@Injectable()
export class RunSandboxUtils {
  // Which sandbox a policy's commands run in.
  private readonly policyModes: Record<ShellAccess, Record<GitAccessKind, SandboxMode>> = {
    none: { none: 'none', history: 'read_only', own_branches: 'confined' },
    confined: { none: 'confined', history: 'confined', own_branches: 'confined' },
  };

  private readonly modes: Record<SandboxMode, (place: SandboxPlace) => HarnessSandbox | null> = {
    none: () => null,
    read_only: () => ({
      writable: [],
      unreachable: Array.from(ALL_HOSTS),
      proxyPort: null,
      approvesCommands: false,
      outsideCommands: [],
    }),
    confined: (place) => ({
      writable: place.writable.concat([place.tmpDir], this.writableCachesOf(place)),
      unreachable: Array.from(place.unreachableHosts),
      proxyPort: place.proxyPort,
      approvesCommands: true,
      outsideCommands: Array.from(place.outsideCommands),
    }),
  };

  // Where each sandbox never writes, by path and by name: a session that runs no command writes only
  // its working folders, so its file tools are denied the data directory only; one that reads git's
  // history writes nothing.
  private readonly noWrites: Record<SandboxMode, (place: SandboxPlace) => string[]> = {
    none: (place) => [place.dataDir],
    read_only: (place) => [place.home, place.dataDir],
    confined: (place) =>
      [place.dataDir].concat(
        this.homeOf(place, HOME_SECRET_DIRS),
        this.homeOf(place, HOME_GIT_CONFIG),
        place.clones,
        place.tickets.flatMap(({ gitData }) =>
          TICKET_GIT_PROTECTED.map((name) => join(gitData, name)),
        ),
        Array.from(new Set(place.tickets.map(({ partial }) => dirname(partial)))),
        place.otherSlotsTickets,
        place.otherWorktrees,
        place.namedFiles.noWrite,
      ),
  };

  private readonly noWriteNames: Record<SandboxMode, readonly string[]> = {
    none: [],
    read_only: NO_WRITE_NAMES,
    confined: NO_WRITE_NAMES,
  };

  // Which of its rules a folder given beside its working folder (--add-dir) must not be within: never
  // a folder it may not read; never one it may not write when it edits files or writes by its
  // commands — a harness may let a session write its working folders whatever its sandbox says.
  private readonly addDirGuards: Record<SandboxMode, Record<FileAccess, FileDenialAccess[]>> = {
    none: { read: ['read'], edit_worktrees: ['read', 'write'] },
    read_only: { read: ['read'], edit_worktrees: ['read', 'write'] },
    confined: { read: ['read', 'write'], edit_worktrees: ['read', 'write'] },
  };

  constructor(
    private readonly paths: PathContainmentUtils,
    private readonly caseless: CaselessGlobUtils,
  ) {}

  // The caches a confined session's commands write: the tools' and the machine's.
  writableCachesOf(place: Pick<SandboxPlace, 'home' | 'machineCaches'>): string[] {
    return SESSION_CACHES.map((path) => join(place.home, path)).concat(place.machineCaches);
  }

  // Which sandbox a session's commands run in, by its policy's shell and git.
  modeOf({ shell, git }: Pick<AgentPolicy, 'shell' | 'git'>): SandboxMode {
    return this.policyModes[shell][git.access];
  }

  // The sandbox of a session by its policy's shell and git; none for one that runs no command.
  of(policy: Pick<AgentPolicy, 'shell' | 'git'>, place: SandboxPlace): HarnessSandbox | null {
    return this.modes[this.modeOf(policy)](place);
  }

  // The session's one table of rules: what it never writes, then what it never reads.
  denialsOf(policy: Pick<AgentPolicy, 'shell' | 'git'>, place: SandboxPlace): FileDenial[] {
    const mode = this.modeOf(policy);
    return this.denied('write', 'path', this.noWrites[mode](place)).concat(
      this.denied('write', 'name', this.noWriteNames[mode]),
      this.denied('read', 'path', this.noReadOf(place)),
      // Blind to case, as macOS's disk is.
      this.denied(
        'read',
        'name',
        NO_READ_NAMES.map((name) => this.caseless.of(name)),
      ),
    );
  }

  // The refusal of the first folder given beside the working folder that its rules protect;
  // null: none. One exception, named: a clone the session works from, given for its guidance,
  // is guarded only by what it may not read — its writes stay denied by the same rules, which hold its
  // Write, Edit and Bash.
  addDirsRefusalOf({ policy, addDirs, denials, clones }: AddDirsInput): DomainError | null {
    const guarded = this.addDirGuards[this.modeOf(policy)][policy.files];
    const refused = (dir: string): boolean => {
      const guards = clones.includes(dir) ? CLONE_ADD_DIR_GUARDS : guarded;
      return denials.some(
        (denial) =>
          denial.scope === 'path' &&
          guards.includes(denial.access) &&
          this.paths.isWithin(denial.target, dir),
      );
    };
    return (
      addDirs
        .filter(refused)
        .map((dir) => new ProtectedFolderAdded(dir))
        .at(0) ?? null
    );
  }

  private noReadOf(place: SandboxPlace): string[] {
    return [place.dataDir].concat(
      this.homeOf(place, HOME_SECRET_DIRS),
      this.homeOf(place, HOME_CREDENTIAL_FILES),
      this.homeOf(place, HOME_NO_READ),
      this.homeOf(place, place.harnessNoRead),
      place.machineNoRead,
      place.sessionBus,
      place.localSecrets,
      place.applicationPaths,
      place.namedFiles.noRead,
    );
  }

  private homeOf({ home }: SandboxPlace, paths: readonly string[]): string[] {
    return paths.map((path) => join(home, path));
  }

  private denied(
    access: FileDenialAccess,
    scope: FileDenialScope,
    targets: readonly string[],
  ): FileDenial[] {
    return targets.map((target) => ({ access, scope, target }));
  }
}
