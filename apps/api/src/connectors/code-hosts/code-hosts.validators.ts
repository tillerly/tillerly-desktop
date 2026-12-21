import { z } from 'zod';

// How a code host's connector answered its last connection test, for an import (D229): it passed, it
// never ran, or it failed — a credential refused or expired, or a test that could not read it.
export const codeHostChoiceStateSchema = z.enum(['working', 'untested', 'failing']);

// A code host an import can read, by the key of its connector, its name, and how its last test went.
export const codeHostChoiceSchema = z.object({
  key: z.string(),
  name: z.string(),
  state: codeHostChoiceStateSchema,
});

// Where a project's repository is: its code host, by the key of the connector its adapter
// reads with, and its slug there; both null for a repository on no code host the service knows.
// A code host a view names: its key and its name, from the catalogue, so that the dashboard names no
// vendor (the Builder's Code host filter).
export const codeHostRefSchema = z.object({
  key: z.string(),
  name: z.string(),
});
