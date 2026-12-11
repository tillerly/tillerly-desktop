import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { inTenant } from '@/lib/query/tenant-key';

// Every key of the page under one root in the tenant shown. A write reads the Policy and what
// was refused again, never a connector's tools, which are read from its server, live.
export const policiesKeys = {
  get all() {
    return inTenant(['policies']);
  },
  get view() {
    return inTenant(['policies', 'view']);
  },
  get refusals() {
    return inTenant(['policies', 'refusals']);
  },
  refusalsOf: (agent: ActorType) => inTenant(['policies', 'refusals', agent]),
  connectorTools: (connectorId: string) => inTenant(['policies', 'connector-tools', connectorId]),
};
