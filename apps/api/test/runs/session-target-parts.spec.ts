import { describe, expect, test } from 'vitest';
import { CiProvidersService } from '../../src/connectors/ci/ci-providers.service';
import type { CiProvider } from '../../src/connectors/ci/ci-provider.port';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { ProjectMapper } from '../../src/projects/project.mapper';
import type { PromptTemplatesService } from '../../src/runs/planning/prompt-templates.service';
import { SessionTargetPartsService } from '../../src/runs/planning/session-target-parts.service';
import type { SessionToolsUtils } from '../../src/runs/planning/utils/session-tools.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { GITHUB_CI_CONFIG_FILES } from '../../src/providers/github/github.constants';
import { GITLAB_CI_CONFIG_FILES } from '../../src/providers/gitlab/gitlab.constants';
import { BITBUCKET_CI_CONFIG_FILES } from '../../src/providers/atlassian/code-host/bitbucket.constants';
import { BUILDKITE_CONFIGURED, buildkite } from './ci-fixtures';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// `SessionTargetPartsService.ciConfigFilesOf`, the `{{ciConfigFiles}}` of a resolver's prompt, over
// `CodeHostsService` with the real `RepositoryUrlUtils` (D164): a project's code host's own CI
// files only — Bitbucket's pipelines, GitHub's workflows, GitLab's `.gitlab-ci.yml` —, Buildkite's
// with its member's credential alone, the common CIs' always, so never empty, and a file both name
// said once.
const OWNER: OwnerRef = { tenantId: 'org-1', memberId: 'member-1' };

// Bitbucket, whose CI is its own, and a code host with none.
const codeHosts = new CodeHostsService(
  [
    { connectorKey: 'bitbucket', ciConfigFiles: BITBUCKET_CI_CONFIG_FILES } as unknown as CodeHost,
    { connectorKey: 'plain', ciConfigFiles: [] } as unknown as CodeHost,
    { connectorKey: 'github', ciConfigFiles: GITHUB_CI_CONFIG_FILES } as unknown as CodeHost,
    { connectorKey: 'gitlab', ciConfigFiles: GITLAB_CI_CONFIG_FILES } as unknown as CodeHost,
  ],
  new RepositoryUrlUtils(),
);

// A CI provider the member has a credential on, configured in a file one of the common CIs has.
const commonCi = {
  connectorKey: 'common-ci',
  configFiles: ['Jenkinsfile'],
  isConfigured: () => Promise.resolve(true),
} as unknown as CiProvider;

const partsOver = (providers: readonly CiProvider[]) =>
  new SessionTargetPartsService(
    codeHosts,
    new CiProvidersService(providers),
    {} as ProjectMapper,
    {} as PromptTemplatesService,
    {} as SessionToolsUtils,
  );

describe("SessionTargetPartsService.ciConfigFilesOf: where a resolver's prompt says a repository's checks are", () => {
  test("Given a project on Bitbucket and a member with a credential on Buildkite, when its CI's files are asked, then they are Bitbucket's, Buildkite's, then the common ones'", async () => {
    const parts = partsOver([buildkite(() => BUILDKITE_CONFIGURED)]);

    expect(await parts.ciConfigFilesOf(OWNER, 'bitbucket')).toBe(
      '`bitbucket-pipelines.yml`, `.buildkite/`, `Jenkinsfile`',
    );
  });

  test("Given a project on a code host with no CI of its own and a member with no CI's credential, when its CI's files are asked, then they are the common ones': never none, so the prompt is never blocked", async () => {
    const parts = partsOver([buildkite()]);

    expect(await parts.ciConfigFilesOf(OWNER, 'plain')).toBe('`Jenkinsfile`');
  });

  test("Given a project on GitHub, when its CI's files are asked, then its workflows come from its code host, then the common ones'", async () => {
    const parts = partsOver([]);

    expect(await parts.ciConfigFilesOf(OWNER, 'github')).toBe(
      '`.github/workflows/`, `Jenkinsfile`',
    );
  });

  test("Given a project on GitLab, when its CI's files are asked, then its pipeline's file comes from its code host, then the common ones'", async () => {
    const parts = partsOver([]);

    expect(await parts.ciConfigFilesOf(OWNER, 'gitlab')).toBe('`.gitlab-ci.yml`, `Jenkinsfile`');
  });

  test("Given a project on no code host, when its CI's files are asked, then no code host's are among them, Bitbucket's neither", async () => {
    const parts = partsOver([]);

    expect(await parts.ciConfigFilesOf(OWNER, null)).not.toContain('bitbucket-pipelines.yml');
  });

  test('Given a CI provider configured in a file of a common CI, when the files are asked, then that file is named once', async () => {
    const parts = partsOver([commonCi]);

    expect(await parts.ciConfigFilesOf(OWNER, 'plain')).toBe('`Jenkinsfile`');
  });
});
