import { Injectable } from '@nestjs/common';
import { raise } from '../../../common/assert';
import { JsonUtils } from '../../../common/utils/json.utils';
import { TextUtils } from '../../../common/utils/text.utils';
import type {
  HarnessUsageReading,
  HarnessUsageWindow,
} from '../../../protocol/harnesses/harnesses.types';
import { USAGE_WINDOW_LINE } from '../claude.constants';
import { ClaudeUsageError } from '../claude.errors';
import type { ClaudeUsageResult } from '../claude.types';
import { usageResultSchema } from '../claude.validators';

// The plan usage of a Claude Code account, read from what `/usage` prints: its windows and their
// resets (`parseText`), taken out of the JSON of print mode (`parseOutput`), which fails with a
// `ClaudeUsageError` saying what Claude Code said instead.
@Injectable()
export class ClaudeUsageUtils {
  constructor(
    private readonly text: TextUtils,
    private readonly json: JsonUtils,
  ) {}

  parseText(text: string): HarnessUsageReading {
    const lines = text.split('\n');
    const windows: HarnessUsageWindow[] = [];
    let last = -1;
    lines.forEach((line, index) => {
      const match = USAGE_WINDOW_LINE.exec(line);
      if (match?.[1] && match[2]) {
        windows.push({
          label: match[1].trim(),
          percent: Number(match[2]),
          resets: match[3]?.trim() ?? null,
        });
        last = index;
      }
    });
    const details =
      last >= 0
        ? lines
            .slice(last + 1)
            .join('\n')
            .trim()
        : '';
    return { windows, details: details || null };
  }

  // The text is the only interface /usage has: when no limit can be read from it, the reading fails
  // with what Claude Code said.
  parseOutput(stdout: string): HarnessUsageReading {
    const parsed = this.resultOf(stdout);
    const text = parsed.result?.trim() ?? '';
    if (parsed.is_error || parsed.local_command !== 'usage') {
      throw new ClaudeUsageError(
        `Claude Code did not run /usage${text ? `: ${this.text.firstLine(text)}` : ''}`,
      );
    }
    const reading = this.parseText(text);
    if (reading.windows.length === 0) {
      throw new ClaudeUsageError(
        `No plan limit in the answer of /usage: ${this.text.firstLine(text) || 'empty answer'}`,
      );
    }
    return reading;
  }

  private resultOf(stdout: string): ClaudeUsageResult {
    return (
      this.json.parseText({ text: stdout, schema: usageResultSchema }) ??
      raise(
        new ClaudeUsageError(
          'Claude Code did not answer /usage: update it to a version that runs /usage in print mode',
        ),
      )
    );
  }
}
