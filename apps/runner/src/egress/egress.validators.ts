import { z } from 'zod';

// What node:http's `clientError` carries beside its message: the bytes it could not read, absent
// when the connection failed for another reason (a timeout, a reset).
export const clientErrorSchema = z.object({
  rawPacket: z.instanceof(Buffer).optional().catch(undefined),
});

// A lookup the machine's resolver could not answer — no such name, no answer in time —, which every
// failure of `getaddrinfo` names: a name never reached that resolves to nothing adds no address to
// refuse (its name stays refused, and its server name is read on every tunnel). Any other failure
// is a fault, and fails the session.
export const lookupFailureSchema = z.object({ syscall: z.literal('getaddrinfo') });
