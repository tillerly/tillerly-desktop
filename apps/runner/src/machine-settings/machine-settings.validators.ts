import { z } from 'zod';

// An absolute path of the machine (POSIX: the Runner runs on macOS and Linux).
export const absolutePathSchema = z.string().regex(/^\/./);

// A variable's name, as a shell writes it.
export const variableNameSchema = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/);

// What a person's machine says of itself to its Runner (D176): the path of each harness's CLI by the harness's key, the caches a session may write, the
// folders it never reads and the variables it is given — each list an addition to the code's, never a
// removal. Written by the Runner only (`tillerly-runner config`), never by a job nor the control plane.
export const machineSettingsSchema = z.object({
  harnessPaths: z.record(z.string().regex(/^[a-z0-9-]+$/), absolutePathSchema),
  caches: z.array(absolutePathSchema),
  noRead: z.array(absolutePathSchema),
  variables: z.array(variableNameSchema),
  // The folders outside a session's working folders a link of them may land on: a build
  // tool's moved output, say. Absent from a file written before it: none.
  linkAllow: z.array(absolutePathSchema).default([]),
});

// A value given on the command line: never none.
export const configValueSchema = z.string().min(1);

// One list of the settings, by its word on the command line.
export const configListWordSchema = z.enum(['cache', 'no-read', 'variable', 'link-allow']);

// What a list's command does.
export const configListActionSchema = z.enum(['add', 'remove']);

// tillerly-runner config <word> [args…] [--unset], as main.ts reads it.
export const configArgumentsSchema = z.object({
  positionals: z.tuple([z.literal('config'), z.string()]).rest(z.string()),
  unset: z.boolean().default(false),
});
