import { RejectedError } from '../../common/domain-error';

// The usage of the plan could not be read: the reading says why, nothing is refused.
export class ClaudeUsageError extends Error {}

// A folder a session works in whose CLAUDE.md Claude Code may import files outside of (D176):
// the person approved it in an interactive session (`hasClaudeMdExternalIncludesApproved`), and an
// import outside is then read past `claudeMdExcludes` through any link — a cache's, `/proc/self`'s.
// Without that approval no outside import is followed (tried on 2.1.280), so the session does not
// start while it stands.
export class OutsideImportsApproved extends RejectedError {
  readonly code = 'HARNESS_OUTSIDE_IMPORTS_APPROVED';

  constructor(folder: string, file: string) {
    super(
      `Claude Code may load files outside ${folder} that its CLAUDE.md imports (hasClaudeMdExternalIncludesApproved in ${file}), past this machine's rules: refused. Set it to false for that folder in ${file}, then start the session again`,
    );
  }
}

// Claude Code's per-folder state that could not be read: whether it lets a CLAUDE.md import
// files outside its folder is unknown, so the session does not start — never read as none.
export class ClaudeConfigUnreadable extends RejectedError {
  readonly code = 'HARNESS_CONFIG_UNREADABLE';

  constructor(file: string) {
    super(
      `${file} could not be read as Claude Code's configuration, so whether it lets a CLAUDE.md import files outside its folder is unknown: refused. Repair or remove the file, then start the session again`,
    );
  }
}
