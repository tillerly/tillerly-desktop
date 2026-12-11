import { EnvironmentUtils } from '../../src/common/utils/environment.utils';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import { GitUtils } from '../../src/projects/utils/git.utils';
import { TextUtils } from '../../src/common/utils/text.utils';

// The Runner's helpers as its module builds them, for the tests that run real processes.
export const processUtils = (): ProcessUtils => new ProcessUtils(new PauseUtils());

// Every git through one door (GitUtils), over these processes: a test records them, or runs them.
export const gitUtils = (processes: ProcessUtils = processUtils()): GitUtils =>
  new GitUtils(processes, new EnvironmentUtils(), new TextUtils());
