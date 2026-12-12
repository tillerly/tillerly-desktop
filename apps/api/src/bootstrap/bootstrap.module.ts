import { Module } from '@nestjs/common';
import { ActorsModule } from '../actors/actors.module';
import { CustomPromptsModule } from '../custom-prompts/custom-prompts.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { MembersModule } from '../members/members.module';
import { BootstrapService } from './bootstrap.service';

// The module of `BootstrapService`, what the API ensures at every start: it imports the harnesses,
// the actors, the members and the Custom prompts (the connectors are global).
@Module({
  imports: [HarnessesModule, ActorsModule, MembersModule, CustomPromptsModule],
  providers: [BootstrapService],
})
export class BootstrapModule {}
