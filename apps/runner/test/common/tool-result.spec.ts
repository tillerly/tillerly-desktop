import { Logger } from '@nestjs/common';
import { describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ToolResultUtils } from '../../src/common/utils/tool-result.utils';
import { TicketNotOfSession } from '../../src/ticket-tools/ticket-tools.errors';

// Proves the Runner's own `ToolResultUtils.guarded`, the shape of its ticket tools' answers: the
// value as JSON, a refusal with its message and `_meta.code`, and a failure that is not a refusal
// answered `Internal error` without its text or cause, which the log keeps.
const results = new ToolResultUtils(new ErrorUtils());

describe('ToolResultUtils.guarded', () => {
  test('Given a handler that answers, when it is guarded, then the value is the text of the result', async () => {
    const result = await results.guarded(async () => ({ claimed: true }));

    expect(result.isError).toBeUndefined();
    expect(
      JSON.parse(String(result.content[0]?.type === 'text' && result.content[0].text)),
    ).toEqual({ claimed: true });
  });

  test('Given a refusal, when it is guarded, then the agent reads its message and its code', async () => {
    const result = await results.guarded(async () => {
      throw new TicketNotOfSession('PAY-2', ['PAY-1']);
    });

    expect(result).toMatchObject({
      isError: true,
      content: [
        {
          type: 'text',
          text: 'PAY-2 is not a ticket of this session (PAY-1): its repository opens in its next session',
        },
      ],
      _meta: { code: 'TICKET_NOT_OF_SESSION' },
    });
  });

  test('Given a failure that is not a refusal, when it is guarded, then the agent reads neither its text nor its cause, and the log does', async () => {
    // given
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    // when
    const result = await results.guarded(async () => {
      throw new Error('UNIQUE constraint failed: tickets.project_id, tickets.key');
    });

    // then
    expect(result).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: 'Internal error' }],
      _meta: { code: 'INTERNAL' },
    });
    expect(logged).toHaveBeenCalledWith(
      'Tool failed: UNIQUE constraint failed: tickets.project_id, tickets.key',
      expect.any(String),
    );
    logged.mockRestore();
  });
});
