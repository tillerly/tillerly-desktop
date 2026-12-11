import { Injectable } from '@nestjs/common';
import type {
  CheckoutProject,
  ScannedRepository,
} from '../../protocol/projects/projects.interface';
import { GitRemoteUtils } from './git-remote.utils';

// Which clone of the repositories folder is a project's: the one with its git remote — the folder of
// the project's name first, when several have it. A project with no remote is the folder of its
// name.
@Injectable()
export class CloneFinderUtils {
  constructor(private readonly remotes: GitRemoteUtils) {}

  find(project: CheckoutProject, clones: readonly ScannedRepository[]): ScannedRepository | null {
    const remoteUrl = project.remoteUrl;
    const candidates =
      remoteUrl === null
        ? clones.filter((clone) => clone.name === project.name)
        : clones.filter((clone) => this.remotes.sameRemote(clone.remoteUrl, remoteUrl));
    return candidates.find((clone) => clone.name === project.name) ?? candidates[0] ?? null;
  }
}
