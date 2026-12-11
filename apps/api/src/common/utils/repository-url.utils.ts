import { Injectable } from '@nestjs/common';
import { GIT_SSH_REMOTE, GIT_URL_REMOTE, SSH_ENDPOINT } from '../common.constants';
import type { RemoteParts, RemoteShape } from '../common.interface';

// A git remote read once, in the core (D164): every code host and every CI provider compares a
// remote through these, so none reads a host where a path names it.
@Injectable()
export class RepositoryUrlUtils {
  // A remote's host and path, whatever its form: SSH or HTTPS, with or without a user, a scheme, a
  // port or ".git" (git@host:owner/repo.git is https://host/owner/repo). The host is lowercased and
  // its SSH endpoint read as itself (git@ssh.host.org:owner/repo.git, as a CI pipeline may
  // declare it, is host.org's); the path keeps its case, as the code host answers it. Null for what
  // names no host: a local folder.
  partsOf(remote: string): RemoteParts | null {
    const trimmed = remote.trim();
    const match = GIT_URL_REMOTE.exec(trimmed) ?? GIT_SSH_REMOTE.exec(trimmed);
    return match && { host: this.hostOf(match[1]), path: match[2] };
  }

  // The repository a remote names on a code host — its path, when its host is the code host's, whole,
  // and its path has the code host's shape; null for any other remote. A segment of the path never
  // names the host: gitlab.com/acme/github.com/x/shop is no repository of github.com's.
  pathOn(remote: string, shape: RemoteShape): string | null {
    const parts = this.partsOf(remote);
    return parts !== null && parts.host === shape.host && shape.path.test(parts.path)
      ? parts.path
      : null;
  }

  // Whether two git remotes name the same repository, whatever their form; a repository's path is
  // compared ignoring its case, as the code hosts read it. What names no host is compared as written.
  same(left: string, right: string): boolean {
    return this.keyOf(left) === this.keyOf(right);
  }

  private keyOf(remote: string): string {
    const parts = this.partsOf(remote);
    return parts === null ? remote.trim() : `${parts.host}/${parts.path.toLowerCase()}`;
  }

  private hostOf(host: string): string {
    return host.toLowerCase().replace(SSH_ENDPOINT, '');
  }
}
