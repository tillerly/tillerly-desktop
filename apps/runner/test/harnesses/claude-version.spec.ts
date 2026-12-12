import { describe, expect, test } from 'vitest';
import { ClaudeVersionUtils } from '../../src/harnesses/claude/utils/claude-version.utils';

// `ClaudeVersionUtils.warningOf` (D176): a Claude Code older than the one tried warns; the same
// version, a newer one or an unknown one does not.
const versions = new ClaudeVersionUtils();

describe('ClaudeVersionUtils.warningOf: a Claude Code older than the one tried (D176)', () => {
  test.each(['2.1.279 (Claude Code)', '2.0.999', '1.9.400'])(
    'Given %s, then it warns',
    (version) => {
      expect(versions.warningOf(version)).toContain('is older than 2.1.280');
    },
  );

  test.each(['2.1.280 (Claude Code)', '2.1.295', '2.2.0', '3.0.0', 'unknown'])(
    'Given %s, then it does not',
    (version) => {
      expect(versions.warningOf(version)).toBeNull();
    },
  );
});
