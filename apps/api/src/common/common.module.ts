import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { CryptoService } from './crypto.service';
import { DomainExceptionFilter } from './filters/domain-exception.filter';
import { AfterAnswerUtils } from './utils/after-answer.utils';
import { ErrorUtils } from './utils/error.utils';
import { IdentityRequestUtils } from './utils/identity-request.utils';
import { JsonUtils } from './utils/json.utils';
import { KeptAliveStreamUtils } from './utils/kept-alive-stream.utils';
import { MoneyUtils } from './utils/money.utils';
import { PaginationUtils } from './utils/pagination.utils';
import { SecretBoxUtils } from './utils/secret-box.utils';
import { BearerUtils } from './utils/bearer.utils';
import { SecretTokenUtils } from './utils/secret-token.utils';
import { TtlCacheUtils } from './utils/ttl-cache.utils';
import { DateFormatUtils } from './utils/date-format.utils';
import { OptionalUtils } from './utils/optional.utils';
import { RepositoryUrlUtils } from './utils/repository-url.utils';
import { SiteUrlUtils } from './utils/site-url.utils';

const UTILS = [
  AfterAnswerUtils,
  BearerUtils,
  DateFormatUtils,
  ErrorUtils,
  IdentityRequestUtils,
  JsonUtils,
  KeptAliveStreamUtils,
  MoneyUtils,
  OptionalUtils,
  PaginationUtils,
  RepositoryUrlUtils,
  SecretBoxUtils,
  SecretTokenUtils,
  SiteUrlUtils,
  TtlCacheUtils,
];

// The global module of what every module uses: `CryptoService`, the utils of `common/utils/` —
// exported, injected like any collaborator, built with `new` in the tests —, and the one exception
// filter, `DomainExceptionFilter`, as `APP_FILTER`.
@Global()
@Module({
  providers: [CryptoService, ...UTILS, { provide: APP_FILTER, useClass: DomainExceptionFilter }],
  exports: [CryptoService, ...UTILS],
})
export class CommonModule {}
