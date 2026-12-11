import { z } from 'zod';

// What node:http's `clientError` carries beside its message: the bytes it could not read, absent
// when the connection failed for another reason (a timeout, a reset).
export const clientErrorSchema = z.object({
  rawPacket: z.instanceof(Buffer).optional().catch(undefined),
});
