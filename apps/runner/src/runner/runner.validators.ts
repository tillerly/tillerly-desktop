import { z } from 'zod';
import { RUNNER_NAME_MAX } from '../protocol/runners/runners.constants';
import { controlPlaneUrlSchema } from '../control-plane/control-plane.validators';
import { PLAIN_HTTP_HOSTS } from './runner.constants';

// The control plane named by --url: in https, but on this machine (D76) — a token and the jobs'
// prompts travel on it.
export const startUrlSchema = controlPlaneUrlSchema.refine(
  (url) => {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' || PLAIN_HTTP_HOSTS.includes(hostname);
  },
  { message: `--url must be https, but on ${PLAIN_HTTP_HOSTS.join(' and ')}` },
);

// tillerly-runner [--url <control plane>] [--name <machine>] [--no-browser]: the control plane is
// this installation's API, and the name the machine's own, when none is given. --service is how its
// service of the user starts it, never typed by its member.
export const runnerArgumentsSchema = z.object({
  url: startUrlSchema.optional(),
  name: z.string().trim().min(1).max(RUNNER_NAME_MAX).optional(),
  'no-browser': z.boolean().optional(),
  service: z.boolean().optional(),
});
