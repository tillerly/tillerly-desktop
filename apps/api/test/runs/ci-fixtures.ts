import { CiProvidersService } from '../../src/connectors/ci/ci-providers.service';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import type { VendorConnectorPresence } from '../../src/connectors/vendors/vendors.interface';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { BuildkiteFailureStrategy } from '../../src/providers/buildkite/ci/buildkite-failure.strategy';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { BuildkiteClient } from '../../src/providers/buildkite/ci/buildkite.client';
import { BuildkiteConnectionUtils } from '../../src/providers/buildkite/ci/utils/buildkite-connection.utils';
import { BuildkiteMapper } from '../../src/providers/buildkite/ci/buildkite.mapper';

// The CI the run tests prepare sessions with: the member's Buildkite connector configured,
// Buildkite's adapter — its logs read over REST (D163) —, and the CI providers of the plug-ins.
//
// The member's Buildkite connector with a credential and a URL: Buildkite is configured.
export const BUILDKITE_CONFIGURED: VendorConnectorPresence = {
  hasCredential: true,
  url: 'https://api.buildkite.com',
};

// Buildkite's own adapter, which no test here asks to read a build: only that its logs are read over
// REST (its `mcp` is null, D163), its files, and whether the member's connector has a credential
// (none by default).
export const buildkite = (
  presence: () => VendorConnectorPresence | null = () => null,
): BuildkiteClient =>
  new BuildkiteClient(
    new BuildkiteConnectionUtils(
      {
        presenceOf: () => Promise.resolve(presence()),
      } as unknown as VendorConnections,
      new VendorFailureSentencesUtils(),
      new BuildkiteFailureStrategy(),
    ),
    new BuildkiteMapper(),
    new RepositoryUrlUtils(),
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
  );

// The CI providers of the plug-ins of the service: Buildkite's.
export const ciProviders = (
  presence: () => VendorConnectorPresence | null = () => null,
): CiProvidersService => new CiProvidersService([buildkite(presence)]);
