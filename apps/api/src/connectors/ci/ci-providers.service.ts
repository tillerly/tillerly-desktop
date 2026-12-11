import { Inject, Injectable } from '@nestjs/common';
import { CiProvider } from './ci-provider.port';
import { CI_PROVIDERS } from './ci.constants';
import type { CiMcp } from './ci.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The CI providers the service reads, by the key of the connector a build was read with.
@Injectable()
export class CiProvidersService {
  constructor(@Inject(CI_PROVIDERS) private readonly providers: readonly CiProvider[]) {}

  // The connectors a Fix the build session needs for its red builds' providers (D163): each
  // provider's own connector, so the session waits for the member's credential whether its logs are
  // read through a vendor MCP server or over REST. Each once; a provider no plug-in brings gives none.
  connectorsOf(providers: readonly string[]): string[] {
    return this.providersOf(providers).map((provider) => provider.connectorKey);
  }

  // The vendor MCP servers and tools of the providers of builds whose logs are read through one,
  // each once; a provider that reads its logs over REST (`mcp` null, D163) gives none, and a
  // provider no plug-in brings any more gives none.
  mcpsOf(providers: readonly string[]): CiMcp[] {
    return this.providersOf(providers).flatMap((provider) => (provider.mcp ? [provider.mcp] : []));
  }

  private providersOf(providers: readonly string[]): CiProvider[] {
    return this.providers.filter((provider) => providers.includes(provider.connectorKey));
  }

  // The files the pipelines of the providers the member has a credential on are configured in: a
  // resolver looks for a repository's checks there. A project names no CI: the member's
  // credentials say which ones they build with. One read per provider, the plug-ins' handful.
  async configFilesOf(owner: OwnerRef): Promise<string[]> {
    const configured = await Promise.all(
      this.providers.map((provider) => provider.isConfigured(owner)),
    );
    return this.providers
      .filter((_provider, index) => configured[index])
      .flatMap((provider) => provider.configFiles);
  }
}
