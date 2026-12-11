import { Injectable } from '@nestjs/common';
import { CLAUDE_TRIED_VERSION } from '../claude.constants';

// Whether the Claude Code a check found is older than the one the Runner's rules were tried on
// (D176): a warning on the Harness page, the session still started. The version is the first
// `x.y.z` of `claude --version`; none read is no warning.
@Injectable()
export class ClaudeVersionUtils {
  warningOf(version: string): string | null {
    const found = this.partsOf(version);
    const tried = this.partsOf(CLAUDE_TRIED_VERSION) ?? [];
    return found !== null && this.isBelow(found, tried)
      ? `Claude Code ${found.join('.')} is older than ${CLAUDE_TRIED_VERSION}, the version this Runner's sandbox and permissions were tried on: update it`
      : null;
  }

  private partsOf(version: string): number[] | null {
    const match = /(\d+)\.(\d+)\.(\d+)/.exec(version);
    return match ? match.slice(1).map(Number) : null;
  }

  // Whether a is below b, part by part.
  private isBelow(a: readonly number[], b: readonly number[]): boolean {
    const differing = a.findIndex((part, index) => part !== (b[index] ?? 0));
    return differing !== -1 && a[differing] < (b[differing] ?? 0);
  }
}
