import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';

// A Permission request of the fake's memory: the person whose session asks, and its view.
export interface FakePermissionRequest {
  userId: string;
  view: PermissionRequestView;
}

// The Permission requests of a tenant.
export interface PermissionRequestsState {
  requests: FakePermissionRequest[];
}
