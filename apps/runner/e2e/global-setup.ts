import { execFileSync } from 'node:child_process';
import { RUNNER_ROOT } from './e2e.constants';

// The Runner bundled with its application (bundle/app, its window and the dashboard), which the specs
// start in Electron: the same build as npm run package's first step. npm, as the shell finds it.
const NPM = 'npm';

export default function globalSetup(): void {
  execFileSync(NPM, ['run', 'bundle'], { cwd: RUNNER_ROOT, stdio: 'inherit' });
}
