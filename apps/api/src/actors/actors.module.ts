import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { ActorMapper } from './actor.mapper';
import { ActorRepository } from './actor.repository';
import { ActorsController } from './actors.controller';
import { ActorsService } from './actors.service';
import { PrismaActorRepository } from './prisma/prisma-actor.repository';
import { ActorRulesUtils } from './utils/actor-rules.utils';
import { ResolverSlotsUtils } from './utils/resolver-slots.utils';

// The actors, the agents of the Agent Runtime: their views, the organization's limit of resolvers
// and each member's own. It imports Members for the guard and `MemberRolesUtils`, and exports
// `ActorsService` and `ResolverSlotsUtils`, the one rule of what runs for a member that the run
// queue reads too.
@Module({
  imports: [MembersModule],
  controllers: [ActorsController],
  providers: [
    ActorsService,
    ActorMapper,
    ActorRulesUtils,
    ResolverSlotsUtils,
    { provide: ActorRepository, useClass: PrismaActorRepository },
  ],
  exports: [ActorsService, ResolverSlotsUtils],
})
export class ActorsModule {}
