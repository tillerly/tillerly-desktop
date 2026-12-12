import { Module } from '@nestjs/common';
import { OneTimeCodeMapper } from './one-time-code.mapper';
import { OneTimeCodeRepository } from './one-time-code.repository';
import { OneTimeCodesService } from './one-time-codes.service';
import { PrismaOneTimeCodeRepository } from './prisma/prisma-one-time-code.repository';
import { OneTimeCodeUtils } from './utils/one-time-code.utils';

// The one-time codes (D189): the one module that writes one_time_codes, asked by the registrations and
// the password resets.
@Module({
  providers: [
    OneTimeCodesService,
    OneTimeCodeMapper,
    OneTimeCodeUtils,
    { provide: OneTimeCodeRepository, useClass: PrismaOneTimeCodeRepository },
  ],
  exports: [OneTimeCodesService],
})
export class OneTimeCodesModule {}
