import { Injectable } from '@nestjs/common';
import { SSH_ENDPOINT } from '../projects.constants';

// One repository whatever the form of its remote: its identity, `host/path` (`identityOf`), its
// host, and whether a clone's remote is a project's (`sameRemote`), a host's SSH endpoint — `ssh.`,
// `altssh.` — read as the host it serves when two are compared. Which code host a remote is on is
// the API's to read, not this.
@Injectable()
export class GitRemoteUtils {
  // "host/path" of a remote, whatever its form: SSH (git@host:path), ssh:// or https:// with a user
  // or a port, with or without .git — the same repository reads the same. Null for what is not a URL
  // of a host (a folder used as a remote).
  identityOf(remoteUrl: string): string | null {
    const match =
      /^(?:[a-z][a-z+.-]*:\/\/)?(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?[:/]([^\s]+?)(?:\.git)?\/?$/i.exec(
        remoteUrl.trim(),
      );
    return match ? `${match[1]}/${match[2]}`.toLowerCase() : null;
  }

  // The host of a remote, in lower case; null for what is not a URL of a host.
  hostOf(remoteUrl: string): string | null {
    return this.identityOf(remoteUrl)?.split('/')[0] ?? null;
  }

  // Whether a clone's remote is the remote of a project, a host's SSH endpoint read as the host.
  sameRemote(clone: string | null, project: string): boolean {
    return clone !== null && this.keyOf(clone) === this.keyOf(project);
  }

  // A remote as it is compared: its identity with no SSH endpoint; what names no host, as written.
  private keyOf(remoteUrl: string): string {
    return this.identityOf(remoteUrl)?.replace(SSH_ENDPOINT, '') ?? remoteUrl;
  }
}
