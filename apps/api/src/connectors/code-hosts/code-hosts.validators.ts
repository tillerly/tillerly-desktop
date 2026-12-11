import { z } from 'zod';

// A code host an import can read, by the key of its connector, and its name.
export const codeHostChoiceSchema = z.object({
  key: z.string(),
  name: z.string(),
});

// Where a project's repository is: its code host, by the key of the connector its adapter
// reads with, and its slug there; both null for a repository on no code host the service knows.
// A code host a view names: its key and its name, from the catalogue, so that the dashboard names no
// vendor (the Builder's Code host filter).
export const codeHostRefSchema = z.object({
  key: z.string(),
  name: z.string(),
});
