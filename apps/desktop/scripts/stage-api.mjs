// npm run bundle:api's last step (D200): the API's bundle, which the API's own script makes (npm run
// bundle -w @tillerly/api: its build in apps/api/bundle/tsc — never apps/api/dist, which npm run dev's
// API watches —, esbuild's of it in apps/api/bundle/dist/app/main.js), copied into bundle/api and
// given its prompts, its schema and migrations, Prisma's configuration of the installed API and its
// node_modules — the API's dependencies and the Prisma CLI, from this repository's installed tree.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sizeOf, stageApi } from './api-staging.mjs';

const REPOSITORY = fileURLToPath(new URL('../../..', import.meta.url));
const OUT = fileURLToPath(new URL('../bundle/api', import.meta.url));
const API_BUNDLE = fileURLToPath(new URL('../../api/bundle/dist', import.meta.url));

rmSync(OUT, { recursive: true, force: true });
cpSync(API_BUNDLE, `${OUT}/dist`, { recursive: true });
const { packages } = stageApi({ repository: REPOSITORY, out: OUT });
console.log(
  `The API staged in bundle/api: ${packages} packages, ${Math.round(sizeOf(OUT) / 1048576)} MB.`,
);
