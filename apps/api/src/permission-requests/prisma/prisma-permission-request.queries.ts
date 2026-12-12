import type { Prisma } from '../../generated/prisma/client';
import type { PermissionRequestStatus } from '../permission-requests.types';

// The Permission requests' Prisma filters (D154), stated once for the repository's reads: a request
// still waiting for its member, and which runs' requests a list of each status reads.
//
// A request still waiting for its member: pending, its run running. Its run's end closes it
// (RunFinished); until that close lands, the run's status already says it is answered by no one.
export const PENDING_ON_A_RUNNING_RUN: Prisma.PermissionRequestWhereInput = {
  status: 'pending',
  run: { status: 'running' },
};

// A list named by its run alone (?runId=): every status of the run's requests.
export const ANY_STATUS = 'any';

// The runs whose requests of a status are listed: a pending one only while its run runs, the others
// — and those of a run, whatever their status — whatever their run became.
export const LISTED_RUN_OF_STATUS: Readonly<
  Record<PermissionRequestStatus | typeof ANY_STATUS, Prisma.RunWhereInput>
> = {
  pending: { status: 'running' },
  allowed: {},
  denied: {},
  closed: {},
  any: {},
};
