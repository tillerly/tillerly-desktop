import { Injectable } from '@nestjs/common';
import { VendorAbsenceUtils } from '../../../connectors/vendors/utils/vendor-absence.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { GITHUB_REPOSITORY_AUDIENCE_QUERY, GITHUB_WRITE_PERMISSIONS } from '../github.constants';
import type { GitHubErrorKind, GitHubRepositoryRef } from '../github.interface';
import { audienceDataSchema, collaboratorPermissionSchema } from '../github.validators';
import { GitHubApiUtils } from './github-api.utils';

// Who sees a repository and who may write in it (D212): what tells whose comments are heard, on its
// pull requests and on its issues.
@Injectable()
export class GitHubAudienceUtils {
  constructor(
    private readonly api: GitHubApiUtils,
    private readonly absence: VendorAbsenceUtils,
  ) {}

  // Whether anyone sees the repository: one GitHub does not say private is taken so.
  async isPublic(
    owner: OwnerRef,
    { owner: account, name }: GitHubRepositoryRef,
    kind: GitHubErrorKind,
  ): Promise<boolean> {
    const { repository } = await this.api.read(
      owner,
      { query: GITHUB_REPOSITORY_AUDIENCE_QUERY, variables: { owner: account, name } },
      audienceDataSchema,
      kind,
    );
    return repository?.isPrivate !== true;
  }

  // Whether a user may write in the repository; not one GitHub does not know.
  async mayWrite(
    owner: OwnerRef,
    parts: GitHubRepositoryRef,
    login: string,
    kind: GitHubErrorKind,
  ): Promise<boolean> {
    return this.permissionOf(owner, parts, login, kind).then(
      (permission) => GITHUB_WRITE_PERMISSIONS.includes(permission),
      (error: unknown) => this.absence.noneOrThrow(error),
    );
  }

  // What GitHub says a user may do in the repository: `admin`, `write`, `read` or `none`. Its REST API
  // answers it; GraphQL tells it only to who may push there.
  async permissionOf(
    owner: OwnerRef,
    { owner: account, name }: GitHubRepositoryRef,
    login: string,
    kind: GitHubErrorKind,
  ): Promise<string> {
    const path = ['repos', account, name, 'collaborators', login, 'permission'];
    const { permission } = await this.api.get(
      owner,
      path.map(encodeURIComponent).join('/'),
      collaboratorPermissionSchema,
      kind,
    );
    return permission;
  }
}
