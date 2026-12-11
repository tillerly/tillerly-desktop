import { Injectable } from '@nestjs/common';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileFailureSchema } from '../../../common/common.validators';
import type { DomainError } from '../../../common/domain-error';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { HarnessStartInput } from '../../harnesses.interface';
import {
  CLAUDE_CONFIG_ABSENT_CODES,
  CLAUDE_CONFIG_DIR_ENV,
  CLAUDE_CONFIG_FILES,
  CLAUDE_HOME_CONFIG_FOLDER,
} from '../claude.constants';
import { ClaudeConfigUnreadable, OutsideImportsApproved } from '../claude.errors';
import type { ClaudeGlobalConfig } from '../claude.types';
import { claudeGlobalConfigTextSchema } from '../claude.validators';

// A session refused while Claude Code may follow its CLAUDE.md's imports outside its folder (D176).
// Without the person's approval no outside import is followed (as Claude Code 2.1.280 behaves), so
// one check closes every way out — a link to a cache, to `/proc/self`, an absolute import. The
// approval is kept per folder in `.claude.json`
// (`projects[<folder>].hasClaudeMdExternalIncludesApproved`), and 2.1.280 matches the session's
// folder's git root, else the folder itself — never a folder above that, nor an `--add-dir`. The
// Runner reads, without writing, each file Claude Code may keep it in (CLAUDE_CONFIG_FILES: in the
// home, in `~/.claude` and in `CLAUDE_CONFIG_DIR`), and refuses when it approves the working
// folder, a folder the session is given, or any folder above them — more than Claude Code matches,
// never less. No file is no approval; a file it cannot read or parse refuses (a check never fails
// open in silence).
@Injectable()
export class ClaudeExternalImportsUtils {
  constructor(private readonly optional: OptionalUtils) {}

  async refusalOf({
    cwd,
    workingFolders,
    home,
    environment,
  }: HarnessStartInput): Promise<DomainError | null> {
    const files = Array.from(
      new Set(
        [home, join(home, CLAUDE_HOME_CONFIG_FOLDER)]
          .concat(this.optional.listOf(environment[CLAUDE_CONFIG_DIR_ENV]))
          .flatMap((folder) => CLAUDE_CONFIG_FILES.map((name) => join(folder, name))),
      ),
    );
    const folders = await this.foldersOf(cwd, workingFolders);
    const refusals = await Promise.all(files.map((file) => this.refusalsIn(file, folders)));
    return refusals.flat().at(0) ?? null;
  }

  // The folders whose approval would reach the session: its working folder, each folder it is
  // given, and every folder above them, as written and as the disk resolves them.
  private async foldersOf(cwd: string, workingFolders: readonly string[]): Promise<string[]> {
    const resolved = await Promise.all(
      [cwd].concat(workingFolders).map((folder) =>
        realpath(folder).then(
          (real) => [folder, real],
          () => [folder],
        ),
      ),
    );
    return Array.from(new Set(resolved.flat().flatMap((folder) => this.withAncestors(folder))));
  }

  private withAncestors(folder: string): string[] {
    const parent = dirname(folder);
    return parent === folder ? [folder] : [folder].concat(this.withAncestors(parent));
  }

  // The refusals one file gives: each folder it approves; none when there is no file; the file
  // itself when it cannot be read or parsed.
  private refusalsIn(file: string, folders: readonly string[]): Promise<DomainError[]> {
    return readFile(file, 'utf8').then(
      (text) => this.approvalsIn(file, text, folders),
      (failure: unknown) =>
        this.optional.itemsWhen(
          !CLAUDE_CONFIG_ABSENT_CODES.includes(fileFailureSchema.parse(failure).code),
          [new ClaudeConfigUnreadable(file)],
        ),
    );
  }

  private approvalsIn(file: string, text: string, folders: readonly string[]): DomainError[] {
    const parsed = claudeGlobalConfigTextSchema.safeParse(text);
    return parsed.success
      ? this.approvedOf(parsed.data, folders).map(
          (folder) => new OutsideImportsApproved(folder, file),
        )
      : [new ClaudeConfigUnreadable(file)];
  }

  private approvedOf(config: ClaudeGlobalConfig, folders: readonly string[]): string[] {
    const projects = new Map(Object.entries(config.projects ?? {}));
    return folders.filter(
      (folder) => projects.get(folder)?.hasClaudeMdExternalIncludesApproved === true,
    );
  }
}
