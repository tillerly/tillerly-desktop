import type { ConnectorPlugin } from '../connectors/connector-plugin.interface';
import { ATLASSIAN_PLUGIN } from './atlassian/atlassian.plugin';
import { BUILDKITE_PLUGIN } from './buildkite/buildkite.plugin';
import { DATADOG_PLUGIN } from './datadog/datadog.plugin';
import { GITHUB_PLUGIN } from './github/github.plugin';
import { GITLAB_PLUGIN } from './gitlab/gitlab.plugin';
import { SLACK_PLUGIN } from './slack/slack.plugin';

// The providers the service knows, an explicit list, never discovered (D130): a new provider is its
// folder, providers/<vendor>/, and one line here. The AppModule, the composition root, is the only file
// of the domain that imports it (npm run boundaries). The order is the catalogue's — what every member
// is given at bootstrap (D30) — and the order the registries of each port hold the adapters in.
export const CONNECTOR_PLUGINS: readonly ConnectorPlugin[] = [
  ATLASSIAN_PLUGIN,
  GITHUB_PLUGIN,
  GITLAB_PLUGIN,
  DATADOG_PLUGIN,
  SLACK_PLUGIN,
  BUILDKITE_PLUGIN,
];
