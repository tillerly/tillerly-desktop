import { describe, expect, test } from 'vitest';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { CiError } from '../../src/connectors/ci/ci.errors';
import { BitbucketFailureStrategy } from '../../src/providers/atlassian/code-host/bitbucket-failure.strategy';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import { JiraFailureStrategy } from '../../src/providers/atlassian/tracker/jira-failure.strategy';
import { JiraError } from '../../src/providers/atlassian/tracker/jira.errors';
import { BuildkiteFailureStrategy } from '../../src/providers/buildkite/ci/buildkite-failure.strategy';
import { GitHubFailureStrategy } from '../../src/providers/github/github-failure.strategy';
import { GitHubError } from '../../src/providers/github/code-host/github.errors';
import { GitLabFailureStrategy } from '../../src/providers/gitlab/gitlab-failure.strategy';
import { GitLabError } from '../../src/providers/gitlab/code-host/gitlab.errors';
import type { GitHubErrorKind } from '../../src/providers/github/github.interface';
import type { GitLabErrorKind } from '../../src/providers/gitlab/gitlab.interface';

// How a connection fails, said once (D196): the models in each vendor's name and credential's word,
// the error of the port that reads, and Jira's own sentences, through the real strategies.
const sentences = new VendorFailureSentencesUtils();
const EXPIRY = { name: 'Team Bitbucket', on: '5 Oct 2026' };

// The error of the port that reads, as GitHub's and GitLab's clients give it.
const gitHubCodeHost: GitHubErrorKind = {
  of: (message, status) => new GitHubError(message, status),
};
const gitLabCodeHost: GitLabErrorKind = {
  of: (message, status) => new GitLabError(message, status),
};

describe('VendorFailureSentencesUtils, the models', () => {
  test('Given Bitbucket, when its connection has no connector or no credential, then both say the one sentence, in its name and credential’s word', () => {
    const failures = sentences.connectionOf(new BitbucketFailureStrategy(), null);

    expect(failures.notFound().message).toBe(
      'Bitbucket has no credential: add one on the Connectors page',
    );
    expect(failures.noCredential('Team Bitbucket').message).toBe(
      'Bitbucket has no credential: add one on the Connectors page',
    );
    expect(failures.noCredential('Team Bitbucket')).toBeInstanceOf(BitbucketError);
  });

  test('Given Bitbucket, when its credential expired, then the sentence names the day, not the connector', () => {
    const error = sentences.connectionOf(new BitbucketFailureStrategy(), null).expired(EXPIRY);

    expect(error.message).toBe(
      'The Bitbucket credential expired on 5 Oct 2026: renew it on the Connectors page',
    );
  });

  test('Given Buildkite, when its API is not reachable, then the CI’s error says why, with no status', () => {
    const error = sentences.unreachableOf(new BuildkiteFailureStrategy(), null)('fetch failed');

    expect(error).toBeInstanceOf(CiError);
    expect(error.message).toBe('Buildkite API not reachable: fetch failed');
    expect((error as CiError).status).toBeUndefined();
  });

  test('Given GitHub, when its connection fails, then it says token, as the error of the port that reads', () => {
    const strategy = new GitHubFailureStrategy();
    const failures = sentences.connectionOf(strategy, gitHubCodeHost);

    expect(failures.noCredential('GitHub')).toBeInstanceOf(GitHubError);
    expect(failures.noCredential('GitHub').message).toBe(
      'GitHub has no token: add one on the Connectors page',
    );
    expect(failures.expired({ name: 'GitHub', on: '1 Nov 2026' }).message).toBe(
      'The GitHub token expired on 1 Nov 2026: renew it on the Connectors page',
    );
    expect(sentences.unreachableOf(strategy, gitHubCodeHost)('timeout').message).toBe(
      'GitHub API not reachable: timeout',
    );
  });

  test('Given GitLab, when it has no token, then it says so in its name, as the error of the port that reads', () => {
    const error = sentences.connectionOf(new GitLabFailureStrategy(), gitLabCodeHost).notFound();

    expect(error).toBeInstanceOf(GitLabError);
    expect(error.message).toBe('GitLab has no token: add one on the Connectors page');
  });
});

describe('VendorFailureSentencesUtils, a vendor’s own sentences', () => {
  test('Given Jira and a site no connector has, when it is refused, then the sentence names the site', () => {
    const error = sentences
      .connectionOf(new JiraFailureStrategy(), 'https://third.atlassian.net')
      .notFound();

    expect(error).toBeInstanceOf(JiraError);
    expect(error.message).toBe(
      'No Jira connector has https://third.atlassian.net as its site: set the Site URL of its connector on the Connectors page',
    );
  });

  test('Given Jira and a connector named, when no site was asked, then the refusal says this site', () => {
    const error = sentences.connectionOf(new JiraFailureStrategy(), null).notFound();

    expect(error.message).toContain('No Jira connector has this site as its site');
  });

  test('Given Jira, when a connector has no credential or an expired one, then the sentence names the connector, not Jira', () => {
    const failures = sentences.connectionOf(new JiraFailureStrategy(), null);

    expect(failures.noCredential('Jira of Acme').message).toBe(
      'Jira of Acme has no credential: add one on the Connectors page',
    );
    expect(failures.expired({ name: 'Jira of Acme', on: '5 Oct 2026' }).message).toBe(
      'The credential of Jira of Acme expired on 5 Oct 2026: renew it on the Connectors page',
    );
  });

  test('Given Jira, when its API is not reachable, then it says Jira, not its API', () => {
    const error = sentences.unreachableOf(new JiraFailureStrategy(), null)('fetch failed');

    expect(error).toBeInstanceOf(JiraError);
    expect(error.message).toBe('Jira not reachable: fetch failed');
  });
});
