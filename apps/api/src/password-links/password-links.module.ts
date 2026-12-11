import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { SignInsModule } from '../sign-ins/sign-ins.module';
import { UsersModule } from '../users/users.module';
import { MemberPasswordLinkController } from './member-password-link.controller';
import { PasswordLinkMapper } from './password-link.mapper';
import { PasswordLinkRepository } from './password-link.repository';
import { PasswordLinksController } from './password-links.controller';
import { PasswordLinksService } from './password-links.service';
import { PrismaPasswordLinkRepository } from './prisma/prisma-password-link.repository';
import { PasswordLinkRulesUtils } from './utils/password-link-rules.utils';

// The password links (D115): the table password_links, a link's page, and the links an
// organization admin makes; the platform makes a super admin's, and deactivation deletes a member's.
@Module({
  imports: [MembersModule, SignInsModule, UsersModule],
  controllers: [PasswordLinksController, MemberPasswordLinkController],
  providers: [
    PasswordLinksService,
    PasswordLinkMapper,
    PasswordLinkRulesUtils,
    { provide: PasswordLinkRepository, useClass: PrismaPasswordLinkRepository },
  ],
  exports: [PasswordLinksService],
})
export class PasswordLinksModule {}
