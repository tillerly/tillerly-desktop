// npm run bundle:api's last step: the API's bundle (bundle/api/dist/app/main.js, esbuild's of
// the API compiled into bundle/api-tsc — never apps/api/dist, which npm run dev's API watches) given
// its prompts, its schema and migrations, Prisma's configuration of the installed API and its
// node_modules — the API's dependencies and the Prisma CLI, from this repository's installed tree.
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sizeOf, stageApi } from './api-staging.mjs';

const REPOSITORY = fileURLToPath(new URL('../../..', import.meta.url));
const OUT = fileURLToPath(new URL('../bundle/api', import.meta.url));

rmSync(fileURLToPath(new URL('../bundle/api-tsc', import.meta.url)), {
  recursive: true,
  force: true,
});
const { packages } = stageApi({ repository: REPOSITORY, out: OUT });
console.log(
  `The API staged in bundle/api: ${packages} packages, ${Math.round(sizeOf(OUT) / 1048576)} MB.`,
);
