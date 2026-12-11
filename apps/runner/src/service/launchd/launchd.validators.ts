import { z } from 'zod';

// launchd's file of the service read back (plutil, in JSON): the variables it states.
export const launchdPlistSchema = z.object({
  EnvironmentVariables: z.record(z.string(), z.string()).default({}),
});
