import { REFUSED_STATUSES } from '../connectors.constants';
import type { CiBuild, CiBuildsQuery, CiMcp } from './ci.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// What the service needs from a CI service: the builds of a commit, the test of its credential, the
// MCP server and tools a Fix the build session reads its red build with, and the files its pipelines
// are configured in. Each is a subclass in a
// provider's folder, provided under CI_PROVIDERS by its plug-in. Outside its adapter, nothing names
// the provider.
export abstract class CiProvider {
  // The connector that holds the provider's credential and address.
  abstract readonly connectorKey: string;

  // Its MCP server and the tools of it a Fix the build session is granted; null when the
  // provider's logs are read over REST through a `CiLogReader` instead of a vendor MCP server
  // (Buildkite, D163).
  abstract readonly mcp: CiMcp | null;

  // The files its pipelines are configured in, in a repository: where a resolver looks for the
  // checks of the code ({{ciConfigFiles}}).
  abstract readonly configFiles: readonly string[];

  // The statuses of its answers that refuse the credential: a connection test marks it refused.
  readonly refusedStatuses: readonly number[] = REFUSED_STATUSES;

  // Whether the member's connector has a credential: a provider without one is not asked for their
  // tickets (D31).
  abstract isConfigured(owner: OwnerRef): Promise<boolean>;

  // The builds of the commit whose pipeline builds this repository. Throws a CiError when the
  // provider cannot be read.
  abstract buildsOf(owner: OwnerRef, query: CiBuildsQuery): Promise<CiBuild[]>;

  // The connection test of the owner's connector: what its credential could read, of a repository of
  // the owner's enabled projects on the connector's code host when it has one (a provider of the same
  // account as the code host reads its runs there). Throws a CiError.
  abstract checkAccess(owner: OwnerRef, repository: string | null): Promise<string>;
}
