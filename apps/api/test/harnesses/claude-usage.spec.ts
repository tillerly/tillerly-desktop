import { describe, expect, test } from 'vitest';
import { ClaudeUsageError } from '@runner/src/harnesses/claude/claude.errors';
import { ClaudeUsageUtils } from '@runner/src/harnesses/claude/utils/claude-usage.utils';
import { UsageAlertsUtils } from '../../src/overview/utils/usage-alerts.utils';
import { TextUtils } from '@runner/src/common/utils/text.utils';
import { JsonUtils } from '@runner/src/common/utils/json.utils';

// `ClaudeUsageUtils` of the Runner, through `@runner/*`: `/usage`'s text read as limits with their
// share and their reset; the JSON of print mode read, failing when `/usage` was sent to the model,
// when no limit is in the answer (with what Claude Code said) and when it is not JSON (asking for a
// newer Claude Code). And the alerts of a usage near and at its limits
// (`UsageAlertsUtils.alertsOf`).
const usage = new ClaudeUsageUtils(new TextUtils(), new JsonUtils());
const usageAlerts = new UsageAlertsUtils();

const USAGE_TEXT = [
  'You are currently using your subscription to power your Claude Code usage',
  '',
  'Current session: 7% used · resets Oct 1 at 1:20pm (Europe/Rome)',
  'Current week (all models): 15% used · resets Oct 3 at 2pm (Europe/Rome)',
  'Current week (Fable): 0% used · resets Oct 3 at 2pm (Europe/Rome)',
  '',
  "What's contributing to your limits usage?",
  'Last 24h · 1711 requests · 32 sessions',
  '  70% of your usage was at >150k context',
].join('\n');

// The result line of a local command: `localCommand` null leaves the field out, as a turn of the
// model's would.
const output = (result: string = USAGE_TEXT, localCommand: string | null = 'usage') =>
  JSON.stringify({
    type: 'result',
    subtype: 'success',
    is_error: false,
    total_cost_usd: 0,
    local_command: localCommand ?? undefined,
    result,
  });

describe('ClaudeUsageUtils.parseText', () => {
  test('Given the text of /usage, when parsed, then each limit has its share and its reset', () => {
    // when
    const reading = usage.parseText(USAGE_TEXT);

    // then
    expect(reading.windows).toEqual([
      { label: 'Current session', percent: 7, resets: 'Oct 1 at 1:20pm (Europe/Rome)' },
      { label: 'Current week (all models)', percent: 15, resets: 'Oct 3 at 2pm (Europe/Rome)' },
      { label: 'Current week (Fable)', percent: 0, resets: 'Oct 3 at 2pm (Europe/Rome)' },
    ]);
    expect(reading.details).toMatch(/^What's contributing to your limits usage\?\nLast 24h/);
  });

  test('Given a limit with no reset, when parsed, then its reset is unknown', () => {
    expect(usage.parseText('Current session: 100% used').windows).toEqual([
      { label: 'Current session', percent: 100, resets: null },
    ]);
  });

  test('Given limits written with spaces around them, a carriage return, a reset of nothing but spaces or a reset across a carriage return, when parsed, then each reset is its words, a reset of spaces reads empty, and the line across a return is no limit', () => {
    const text = [
      '  Current session :  7.5%  used  ·  resets  Oct 1  at\t1:20pm   ',
      'Current week (all models): 15% used · resets Oct 3 at 2pm (Europe/Rome)\r',
      'Current week (Fable): 0% used · resets   ',
      'Current month: 1% used · resets Oct\r3',
      'Current year: 1% used · resets',
    ].join('\n');

    expect(usage.parseText(text).windows).toEqual([
      { label: 'Current session', percent: 7.5, resets: 'Oct 1  at\t1:20pm' },
      { label: 'Current week (all models)', percent: 15, resets: 'Oct 3 at 2pm (Europe/Rome)' },
      { label: 'Current week (Fable)', percent: 0, resets: '' },
    ]);
  });
});

describe('ClaudeUsageUtils.parseOutput', () => {
  test('Given the JSON of claude -p /usage, when parsed, then it reads the text of the local command', () => {
    expect(usage.parseOutput(output()).windows).toHaveLength(3);
  });

  test('Given a Claude Code that sent /usage to the model, when parsed, then the reading fails', () => {
    expect(() => usage.parseOutput(output('I cannot show usage.', null))).toThrow(ClaudeUsageError);
  });

  test('Given an answer with no limit, when parsed, then the reading fails with what Claude Code said', () => {
    expect(() => usage.parseOutput(output('You are using an API key'))).toThrow(
      'No plan limit in the answer of /usage: You are using an API key',
    );
  });

  test('Given an output that is not JSON, when parsed, then the reading asks for a newer Claude Code', () => {
    expect(() => usage.parseOutput('error: unknown option')).toThrow(/update it/);
  });
});

describe('UsageAlertsUtils.alertsOf', () => {
  const windows = [
    { label: 'Current session', percent: 92, resets: 'Oct 1 at 1:20pm' },
    { label: 'Current week (all models)', percent: 100, resets: null },
    { label: 'Current week (Fable)', percent: 40, resets: 'Oct 3 at 2pm' },
  ];

  test('Given limits near and at their end, when checked, then it warns for one and errs for the other', () => {
    // when
    const alerts = usageAlerts.alertsOf({ harnessName: 'Claude Code', windows });

    // then
    expect(alerts).toEqual([
      {
        level: 'warning',
        title: 'Claude Code: Current session at 92%',
        message: 'At 100% the sessions of the agents fail until it resets Oct 1 at 1:20pm',
      },
      {
        level: 'error',
        title: 'Claude Code: Current week (all models) limit reached',
        message: 'The sessions of the agents fail until it resets',
      },
    ]);
  });
});
