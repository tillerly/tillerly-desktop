import { Inject, Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { Registry } from '../../common/registry';
import { RepositoryUrlUtils } from '../../common/utils/repository-url.utils';
import { CodeHost } from './code-host.port';
import { CODE_HOSTS, NO_CODE_HOST, OPENS_AN_IMPORT } from './code-hosts.constants';
import { CodeHostAdapterMissing, NoCodeHostCredential } from './code-hosts.errors';
import type {
  CodeHostLocation,
  CredentialedConnector,
  PullRequestLinkFacts,
} from './code-hosts.interface';
import type { CodeHostChoice, CodeHostRef } from './code-hosts.types';

// The code hosts the service reads, each a CodeHost adapter, by the key of its connector: the one a
// project's repository is on (projects.code_host), and the one a git remote names.
@Injectable()
export class CodeHostsService {
  private readonly hosts: Registry<CodeHost>;

  constructor(
    @Inject(CODE_HOSTS) hosts: readonly CodeHost[],
    private readonly repositories: RepositoryUrlUtils,
  ) {
    this.hosts = new Registry(
      hosts,
      (host) => host.connectorKey,
      (key) => new CodeHostAdapterMissing(key),
    );
  }

  // The code host a project's repository is on, by the key its scan or its import saved; refused for
  // none, or one no plug-in brings. A project with a repository has one (a CHECK of projects).
  of(codeHost: string | null): CodeHost {
    return this.hosts.get(codeHost ?? '');
  }

  // The code host an import reads: the one it names, else the first whose last test passed or never
  // ran, else the first the member has a credential on — whose refusal the import then says (D229).
  // Refused for a key of no code host, and, naming none, for a member with a credential on none — a
  // refusal that names no vendor, none being chosen.
  forImport(codeHost: string | undefined, choices: readonly CodeHostChoice[]): CodeHost {
    return this.hosts.get(codeHost ?? this.openedOf(choices).key);
  }

  // The code hosts an import can read for a member: those whose connector holds a credential of
  // theirs, in the order of the plug-ins, each with how its last test went.
  importChoices(credentialed: readonly CredentialedConnector[]): CodeHostChoice[] {
    return this.hosts
      .all()
      .flatMap((host) =>
        credentialed
          .filter(({ key }) => key === host.connectorKey)
          .map(({ key, state }) => ({ key, name: host.name, state })),
      );
  }

  private openedOf(choices: readonly CodeHostChoice[]): CodeHostChoice {
    return assertFound(
      choices.find(({ state }) => OPENS_AN_IMPORT.includes(state)) ?? choices.at(0),
      () => new NoCodeHostCredential(),
    );
  }

  // The page of a pull request on its code host, which the dashboard links to; null without a code
  // host the service knows, a repository or a pull request.
  pullRequestUrlOf({ codeHost, repo, id }: PullRequestLinkFacts): string | null {
    const host = this.hosts.find(codeHost ?? '');
    return host && repo && id !== null ? host.pullRequestUrl({ repo, id }) : null;
  }

  // What a resolver's prompt calls the code host its repository is on ({{codeHostName}}); empty for a
  // project on none the service knows.
  nameOf(codeHost: string | null): string {
    return this.hosts.find(codeHost ?? '')?.name ?? '';
  }

  // A project's code host as a view names it, its key and its name; null for none the service knows.
  refOf(codeHost: string | null): CodeHostRef | null {
    const host = this.hosts.find(codeHost ?? '');
    return host && { key: host.connectorKey, name: host.name };
  }

  // The page that opens a pull request from a branch of a project's repository, which a resolver's
  // prompt names; null for a project on no code host.
  pullRequestCreateUrlOf(
    { codeHost, codeHostRepo }: CodeHostLocation,
    sourceBranch: string,
  ): string | null {
    const host = this.hosts.find(codeHost ?? '');
    return host && codeHostRepo ? host.pullRequestCreateUrl(codeHostRepo, sourceBranch) : null;
  }

  // The SSH URL the Runner clones a project's repository from (D83); null for a project on no code
  // host.
  sshCloneUrlOf({ codeHost, codeHostRepo }: CodeHostLocation): string | null {
    const host = this.hosts.find(codeHost ?? '');
    return host && codeHostRepo ? host.sshCloneUrlOf(codeHostRepo) : null;
  }

  // The hosts of every code host: a confined session reaches none of them (D87), whichever its
  // project's is, so that no git login of the member's is found on any.
  unreachableHosts(): string[] {
    return this.hosts.all().flatMap((host) => host.hosts);
  }

  // The files the own CI of the code host a project's repository is on is configured in: a resolver
  // looks for its checks there. None for a code host with no CI, or a project on none.
  ciConfigFilesOf(codeHost: string | null): readonly string[] {
    return this.hosts.find(codeHost ?? '')?.ciConfigFiles ?? [];
  }

  // The code host and the repository slug of a git remote: the code host whose host it names, compared
  // whole after its SSH endpoint is read as it, and whose path's shape its path has (D164) — one at
  // most, whatever the plug-ins' order. Both null for no remote, or a remote no code host declares.
  locate(remoteUrl: string | null): CodeHostLocation {
    const remote = remoteUrl ?? '';
    const located = this.hosts.all().map((host) => ({
      codeHost: host.connectorKey,
      codeHostRepo: this.repositories.pathOn(remote, host.remote),
    }));
    return located.find(({ codeHostRepo }) => codeHostRepo !== null) ?? NO_CODE_HOST;
  }
}
