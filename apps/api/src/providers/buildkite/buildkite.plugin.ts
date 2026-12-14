import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { BuildkiteClient } from './ci/buildkite.client';
import { BUILDKITE_CONNECTOR } from './ci/buildkite.constants';
import { BuildkiteConnectionUtils } from './ci/utils/buildkite-connection.utils';
import { BuildkiteFailureStrategy } from './ci/buildkite-failure.strategy';
import { BuildkiteLogReader } from './ci/buildkite-log-reader.client';
import { BuildkiteMapper } from './ci/buildkite.mapper';

// Buildkite: the CI provider whose builds the Builder follows (CiProvider), read over its REST API,
// read-only. A Fix the build session reads a red build's logs over the same REST API through the
// CiLogReader (D163) — not a vendor MCP server —, so the one `buildkite` connector's token carries
// `read_builds` and `read_build_logs`.
export const BUILDKITE_PLUGIN: ConnectorPlugin = {
  connectors: [BUILDKITE_CONNECTOR],
  integrations: [],
  providers: [
    BuildkiteClient,
    BuildkiteLogReader,
    BuildkiteConnectionUtils,
    BuildkiteFailureStrategy,
    BuildkiteMapper,
  ],
  codeHosts: [],
  ticketTrackers: [],
  ciProviders: [BuildkiteClient],
  ciLogReaders: [BuildkiteLogReader],
};
