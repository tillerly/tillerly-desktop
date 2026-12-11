import { z } from 'zod';
import { idSchema } from '../common/common.validators';
import { WORK_TENANT_NAME_MAX } from './tenants.constants';

// Whose work a job or a notification is (D175): a person's Runner serves every tenant of
// theirs, and names each in its sessions, notifications, confirmations and logs — its id, and its name
// as the API words it ("Personal", or the organization's). The Runner only shows it: no folder of a run
// changes with it, the ids being unique across tenants.
export const workTenantSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(WORK_TENANT_NAME_MAX),
});
