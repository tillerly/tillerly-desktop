import { Global, Module } from '@nestjs/common';
import { BearerUtils } from './utils/bearer.utils';
import { ErrorUtils } from './utils/error.utils';
import { JsonUtils } from './utils/json.utils';
import { OptionalUtils } from './utils/optional.utils';
import { TextUtils } from './utils/text.utils';
import { TtlCacheUtils } from './utils/ttl-cache.utils';
import { JsonFileService } from './json-file.service';
import { RunnerExitService } from './runner-exit.service';
import { CoalesceUtils } from './utils/coalesce.utils';
import { EnvironmentUtils } from './utils/environment.utils';
import { FileFailureUtils } from './utils/file-failure.utils';
import { PathContainmentUtils } from './utils/path-containment.utils';
import { PauseUtils } from './utils/pause.utils';
import { PrivateFolderUtils } from './utils/private-folder.utils';
import { ProcessUtils } from './utils/process.utils';

// The Runner's CommonModule: the helpers every part of it uses, the harness adapters among them
// (ProcessUtils, EnvironmentUtils, JsonFileService), and CoalesceUtils, which the reports of the
// harnesses, the folder and the worktrees each run one at a time with; RunnerExitService, the end of
// the process asked from inside it. Not the API's — that one opens
// secret.key and answers HTTP refusals, and the Runner does neither.
const COMMON = [
  BearerUtils,
  CoalesceUtils,
  EnvironmentUtils,
  ErrorUtils,
  FileFailureUtils,
  JsonFileService,
  JsonUtils,
  OptionalUtils,
  PathContainmentUtils,
  PauseUtils,
  PrivateFolderUtils,
  ProcessUtils,
  RunnerExitService,
  TextUtils,
  TtlCacheUtils,
];

// The Runner's own copies of the generic code (D96), global: every helper above, provided once.
@Global()
@Module({ providers: COMMON, exports: COMMON })
export class RunnerCommonModule {}
