import { Injectable } from '@nestjs/common';
import { VendorAbsenceUtils } from '../../../connectors/vendors/utils/vendor-absence.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { GITLAB_DEVELOPER, GITLAB_PRIVATE } from '../gitlab.constants';
import type { GitLabErrorKind } from '../gitlab.interface';
import { memberSchema, membersSchema, visibilitySchema } from '../gitlab.validators';
import { GitLabApiUtils } from './gitlab-api.utils';

// Who sees a project and who may write in it (D212): what tells whose notes are heard, on its merge
// requests and on its issues.
@Injectable()
export class GitLabAudienceUtils {
  constructor(
    private readonly api: GitLabApiUtils,
    private readonly absence: VendorAbsenceUtils,
  ) {}

  // Whether more than its members see the project: one GitLab says no visibility of is taken so.
  async isPublic(owner: OwnerRef, slug: string, kind: GitLabErrorKind): Promise<boolean> {
    const { visibility } = await this.api.get(owner, this.pathOf(slug), visibilitySchema, kind);
    return visibility !== GITLAB_PRIVATE;
  }

  // Whether a user is a member of the project, or of a group it is in, who pushes to it: GitLab
  // answers 404 for who is no member.
  async mayWrite(
    owner: OwnerRef,
    slug: string,
    userId: string,
    kind: GitLabErrorKind,
  ): Promise<boolean> {
    const path = `${this.pathOf(slug)}/members/all/${encodeURIComponent(userId)}`;
    return this.api.get(owner, path, memberSchema, kind).then(
      (member) => member.access_level >= GITLAB_DEVELOPER,
      (error: unknown) => this.absence.noneOrThrow(error),
    );
  }

  // Refused when the token may not read the members of a project anyone sees, which say whose notes
  // are heard.
  async assertMembersRead(owner: OwnerRef, slug: string, kind: GitLabErrorKind): Promise<void> {
    if (!(await this.isPublic(owner, slug, kind))) return;
    await this.api.get(owner, `${this.pathOf(slug)}/members/all?per_page=1`, membersSchema, kind);
  }

  private pathOf(slug: string): string {
    return `projects/${this.api.projectIdOf(slug)}`;
  }
}
