import type { PermissionAnswer } from '@tillerly/runner/protocol/policies/policies.types';
import { SLOT_NAMES } from '../runs/runs.constants';
import type { PermissionRequestStatus } from '@tillerly/contracts/permission-requests/permission-requests.types';

// The refusal of a Permission request the fake's world does not hold (schema rules only, D172).
export const PERMISSION_REQUEST_NOT_FOUND = 'PERMISSION_REQUEST_NOT_FOUND';

export const PERMISSION_PARAM = 'id';

// The example's Permission request, waiting for the example person (D154): its id is a UUID, as the
// Runner gives one and as the answer pushed on its stream names it (permissionAnsweredSchema).
export const EXAMPLE_PERMISSION_REQUEST = {
  id: '6f1d2c3e-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
  slotName: SLOT_NAMES.resolver,
  target: 'npm run test:e2e',
  minutesAgo: 3,
} as const;

// Where a request is once answered: denied when its answer is deny, allowed else.
export const STATUS_OF_ANSWER: Record<PermissionAnswer, PermissionRequestStatus> = {
  once: 'allowed',
  session: 'allowed',
  always: 'allowed',
  deny: 'denied',
};
