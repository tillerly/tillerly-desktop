import { describe, expect, test } from 'vitest';
import { ApiError } from '@/lib/http/client';
import { meView, superAdminView } from '@/mocks/fixtures/members';
import { isSignedOut, panelAccessOf } from './access';

// Who is asking, as the control panel sees them (D116): what PanelShell draws for each.

describe('panelAccessOf', () => {
  test('Given who is asking read, then a super admin is one and anyone else a member', () => {
    expect(panelAccessOf({ status: 'success', data: superAdminView, error: null })).toBe(
      'superAdmin',
    );
    expect(panelAccessOf({ status: 'success', data: meView, error: null })).toBe('member');
  });

  test('Given it is being read, then pending; refused NOT_SIGNED_IN, signed out; any other failure, failed', () => {
    const signedOut = new ApiError(401, 'NOT_SIGNED_IN', 'Sign in to use the service.');
    const broken = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong.');

    expect(panelAccessOf({ status: 'pending', data: undefined, error: null })).toBe('pending');
    expect(panelAccessOf({ status: 'error', data: undefined, error: signedOut })).toBe('signedOut');
    expect(panelAccessOf({ status: 'error', data: undefined, error: broken })).toBe('failed');
  });
});

describe('isSignedOut', () => {
  test('Given a refusal NOT_SIGNED_IN, then yes; another error or none, no', () => {
    expect(isSignedOut(new ApiError(401, 'NOT_SIGNED_IN', 'x'))).toBe(true);
    expect(isSignedOut(new ApiError(403, 'NOT_A_SUPER_ADMIN', 'x'))).toBe(false);
    expect(isSignedOut(null)).toBe(false);
  });
});
