import { describe, expect, test } from 'vitest';
import { ApiError, CLIENT_ERROR_CODES, saidBeside } from './client';

// `saidBeside`, the rejection of a write a page awaits: a refusal of the API — the network's too —
// owes nothing more, its mutation's error says it beside the control; anything else is thrown again.
describe('saidBeside', () => {
  test('Given a refusal of the API, or the network down, when the write is rejected, then nothing more is owed', () => {
    expect(saidBeside(new ApiError(400, 'REQUEST_REJECTED', 'Refused'))).toBeUndefined();
    expect(saidBeside(new ApiError(0, CLIENT_ERROR_CODES.network, 'Failed'))).toBeUndefined();
  });

  test('Given a failure that is no refusal of the API, a bug, when the write is rejected, then it is thrown again', () => {
    const bug = new TypeError('connector is undefined');

    expect(() => saidBeside(bug)).toThrow(bug);
  });
});
