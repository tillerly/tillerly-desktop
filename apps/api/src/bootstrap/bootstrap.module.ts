import { Module } from '@nestjs/common';
import { ActorsModule } from '../actors/actors.module';
import { CustomPromptsModule } from '../custom-prompts/custom-prompts.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { MembersModule } from '../members/members.module';
import { BootstrapService } from './bootstrap.service';

@Module({
  imports: [HarnessesModule, ActorsModule, MembersModule, CustomPromptsModule],
  providers: [BootstrapService],
})
export class BootstrapModule {}
