import { Injectable } from '@nestjs/common';
import type { FileDenial } from '../../harnesses.interface';
import { CLAUDE_FILE_DENIAL_FORMS } from '../claude.constants';
import type { ClaudeSandboxDenials } from '../claude.interface';

// A session's one table of rules (D176) in Claude Code's three words for it: its sandbox's
// `denyWrite` and `denyRead`, which hold its commands, its permissions' `Edit(...)` and `Read(...)`,
// which hold its file tools — the sandbox confines Bash only —, and its `claudeMdExcludes`, which
// hold a CLAUDE.md's imports. Each rule is written in each from the same row of
// CLAUDE_FILE_DENIAL_FORMS, so that the three never disagree.
@Injectable()
export class ClaudeFileRulesUtils {
  sandboxOf(denials: readonly FileDenial[]): ClaudeSandboxDenials {
    return {
      denyWrite: this.sandboxFormsOf(denials.filter((denial) => denial.access === 'write')),
      denyRead: this.sandboxFormsOf(denials.filter((denial) => denial.access === 'read')),
    };
  }

  // The permission rules that deny the file tools what the table denies.
  permissionsOf(denials: readonly FileDenial[]): string[] {
    return denials.flatMap(({ access, scope, target }) =>
      CLAUDE_FILE_DENIAL_FORMS[access][scope].permission(target),
    );
  }

  // The memory files no CLAUDE.md loads: the rows it may not read, an import being read by
  // Claude Code itself, past the Read rules.
  memoryExcludesOf(denials: readonly FileDenial[]): string[] {
    return denials.flatMap(({ access, scope, target }) =>
      CLAUDE_FILE_DENIAL_FORMS[access][scope].memoryExcludes(target),
    );
  }

  private sandboxFormsOf(denials: readonly FileDenial[]): string[] {
    return denials.map(({ access, scope, target }) =>
      CLAUDE_FILE_DENIAL_FORMS[access][scope].sandbox(target),
    );
  }
}
