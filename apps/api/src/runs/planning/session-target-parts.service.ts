import { Injectable } from '@nestjs/common';
import type { ActorType } from '../../actors/actors.types';
import { CiProvidersService } from '../../connectors/ci/ci-providers.service';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import { ProjectMapper } from '../../projects/project.mapper';
import type { ProjectConnection, ProjectRecord } from '../../projects/projects.interface';
import type { CheckoutProject } from '@tillerly/runner/protocol/projects/projects.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { COMMON_CI_CONFIG_FILES } from './planning.constants';
import { PromptTemplatesService } from './prompt-templates.service';
import type { GuideVariables } from './planning.types';
import { SessionToolsUtils } from './utils/session-tools.utils';

// What every session target is made of, whatever its actor: its projects as the Runner's checkout
// names them, their connectors, the guides of the integrations it reaches, and the files a
// repository's CI may be configured in.
@Injectable()
export class SessionTargetPartsService {
  constructor(
    private readonly codeHosts: CodeHostsService,
    private readonly ciProviders: CiProvidersService,
    private readonly projectMapper: ProjectMapper,
    private readonly prompts: PromptTemplatesService,
    private readonly sessionTools: SessionToolsUtils,
  ) {}

  // A project as its job names it to the Runner's checkout: found in the member's folder, or cloned by
  // the Runner from the SSH URL its code host gives (D83).
  checkoutProjectOf(project: ProjectRecord): CheckoutProject {
    return this.projectMapper.toCheckoutProject(project, this.codeHosts.sshCloneUrlOf(project));
  }

  // The connectors of the repositories of a plan: the planner and the publisher use theirs.
  connectionsOf(projects: readonly ProjectRecord[]): ProjectConnection[] {
    return projects.flatMap((project) => this.projectMapper.connectionsOf(project));
  }

  // The guides of the integrations a session reaches, as its prompt's variables.
  guidesOf(actorType: ActorType, connections: readonly ProjectConnection[]): GuideVariables {
    return this.prompts.guideVariablesOf(this.sessionTools.guidesOf({ actorType, connections }));
  }

  // Where a resolver's prompt says a repository's checks are ({{ciConfigFiles}}): the files of
  // the own CI of its project's code host, if it has one, of the CI providers its member has a
  // credential on, then of the CIs no plug-in brings; each once, quoted, and never none.
  async ciConfigFilesOf(owner: OwnerRef, codeHost: string | null): Promise<string> {
    const files = new Set([
      ...this.codeHosts.ciConfigFilesOf(codeHost),
      ...(await this.ciProviders.configFilesOf(owner)),
      ...COMMON_CI_CONFIG_FILES,
    ]);
    return [...files].map((file) => `\`${file}\``).join(', ');
  }
}
