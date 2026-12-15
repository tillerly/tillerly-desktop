// The release's control plane (D180), written beside the application's main process
// (bundle/desktop/release.json) when the build is given one: TILLERLY_RELEASE_URL, the release pipeline's.
// The person never sees nor types it. A build with none — development, the end-to-end tests — writes
// none and removes an earlier one: --url names the control plane there.
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RELEASE = fileURLToPath(new URL('../bundle/desktop/release.json', import.meta.url));
const given = process.env.TILLERLY_RELEASE_URL ?? '';

rmSync(RELEASE, { force: true });
if (given !== '') {
  const url = new URL(given);
  if (url.protocol !== 'https:') {
    console.error(`TILLERLY_RELEASE_URL must be an https URL, not ${url.protocol}`);
    process.exit(1);
  }
  writeFileSync(RELEASE, `${JSON.stringify({ controlPlane: url.href.replace(/\/+$/, '') })}\n`);
  console.log(`The release signs in to ${url.host}`);
}
