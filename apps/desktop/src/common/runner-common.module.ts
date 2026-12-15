import { Global, Module } from '@nestjs/common';
import { BearerUtils } from './utils/bearer.utils';
import { ErrorUtils } from './utils/error.utils';
import { JsonUtils } from './utils/json.utils';
import { OptionalUtils } from './utils/optional.utils';
import { TextUtils } from './utils/text.utils';
import { TtlCacheUtils } from './utils/ttl-cache.utils';
import { JsonFileService } from './json-file.service';
import { CoalesceUtils } from './utils/coalesce.utils';
import { EnvironmentUtils } from './utils/environment.utils';
import { FileFailureUtils } from './utils/file-failure.utils';
import { PathContainmentUtils } from './utils/path-containment.utils';
import { PauseUtils } from './utils/pause.utils';
import { PrivateFolderUtils } from './utils/private-folder.utils';
import { ProcessUtils } from './utils/process.utils';

// Tillerly Desktop's CommonModule (D200): the helpers every part of it uses, copied from the Runner's
// and trimmed to what it calls — the processes, the environments, the JSON files, CoalesceUtils for
// what runs one at a time. Not the API's, which answers HTTP refusals.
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
  TextUtils,
  TtlCacheUtils,
];

// The application's own copies of the generic code (D96, D200), global: every helper above,
// provided once.
@Global()
@Module({ providers: COMMON, exports: COMMON })
export class RunnerCommonModule {}
