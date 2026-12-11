import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ActorsService } from '../actors/actors.service';
import { ConnectorsService } from '../connectors/connectors.service';
import { PromptRevisionsService } from '../custom-prompts/prompt-revisions.service';
import { HarnessesService } from '../harnesses/harnesses.service';
import { DevelopmentSeedService } from '../tenancy/development-seed.service';
import { MembersService } from '../members/members.service';

// Creates what the dashboard needs on first start, in the order each part needs the one before:
// first the development seed (in development: the development user and their password), then what each
// member is given, then the revisions of the Default prompts as their files hold them now.
// Every owner adds only what is missing, so the user's changes survive restarts.
@Injectable()
export class BootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger('BootstrapService');

  constructor(
    private readonly seed: DevelopmentSeedService,
    private readonly members: MembersService,
    private readonly harnesses: HarnessesService,
    private readonly connectors: ConnectorsService,
    private readonly actors: ActorsService,
    private readonly promptRevisions: PromptRevisionsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seed.prepare();
    const owners = await this.members.owners();
    await this.harnesses.ensureDefaults();
    await this.connectors.ensureDefaults(owners);
    await this.actors.ensureDefaults();
    await this.promptRevisions.recordDefaults();
    this.logger.log('Defaults ready');
  }
}
