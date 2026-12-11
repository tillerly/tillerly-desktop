import { Injectable } from '@nestjs/common';
import {
  GITLAB_FORBIDDEN_STATUS,
  GITLAB_NOT_FOUND_STATUS,
  GITLAB_QUERY_REFUSED_STATUS,
  GITLAB_RATE_LIMIT_STATUS,
  GITLAB_SECOND_MS,
  GITLAB_UNAUTHORIZED_STATUS,
} from '../gitlab.constants';
import type { GitLabErrorKind } from '../gitlab.interface';
import type { GitLabGraphQlError } from '../gitlab.types';
import { restErrorSchema } from '../gitlab.validators';
import type { VendorError } from '../../../connectors/connectors.errors';
import { JsonUtils } from '../../../common/utils/json.utils';

// What GitLab's failures say, in its words, as the error of the port that read (GitLabErrorKind). A
// rate limit reached is "try again at its reset", never a token refused: GitLab answers it 429.
@Injectable()
export class GitLabFailureUtils {
  constructor(private readonly json: JsonUtils) {}

  // A status that is not a success, from its headers and its body.
  answered(kind: GitLabErrorKind, status: number, text: string, headers: Headers): VendorError {
    return status === GITLAB_RATE_LIMIT_STATUS
      ? this.rateLimited(kind, this.resetOf(headers))
      : kind.of(this.reasonOf(status, this.messageOf(text)), status);
  }

  private rateLimited(kind: GitLabErrorKind, reset: Date | null): VendorError {
    const when = reset ? `after ${reset.toISOString()}` : 'in a minute';
    return kind.of(`GitLab's rate limit is reached: try again ${when}`, GITLAB_RATE_LIMIT_STATUS);
  }

  // When the limit resets: after `retry-after` seconds, else at `ratelimit-reset` (seconds since the
  // epoch); null when neither says — GitLab's lists of projects and its users answer no such header.
  private resetOf(headers: Headers): Date | null {
    return (
      this.dateOf(
        headers.get('retry-after'),
        (seconds) => Date.now() + seconds * GITLAB_SECOND_MS,
      ) ?? this.dateOf(headers.get('ratelimit-reset'), (seconds) => seconds * GITLAB_SECOND_MS)
    );
  }

  // A GraphQL query GitLab answered with errors, or with no data: in its words.
  refusedQuery(kind: GitLabErrorKind, errors: readonly GitLabGraphQlError[]): VendorError {
    const words = errors.map((error) => error.message).join('; ') || 'no data';
    return kind.of(`GitLab refused the query: ${words}`, GITLAB_QUERY_REFUSED_STATUS);
  }

  private dateOf(header: string | null, toMs: (seconds: number) => number): Date | null {
    const date = new Date(toMs(Number(header ?? Number.NaN)));
    return Number.isFinite(date.getTime()) ? date : null;
  }

  private reasonOf(status: number, message: string | null): string {
    const answered: Readonly<Record<number, string>> = {
      [GITLAB_UNAUTHORIZED_STATUS]:
        'GitLab refused the token (401): it is wrong, expired or revoked',
      [GITLAB_FORBIDDEN_STATUS]: `GitLab refused the request (403): ${message ?? 'the token lacks a permission'}`,
      [GITLAB_NOT_FOUND_STATUS]:
        'GitLab does not show it to the token (404): check the groups and the projects it may read',
    };
    return answered[status] ?? `GitLab answered ${status}${message ? `: ${message}` : ''}`;
  }

  // GitLab's sentence: its `message`, else its `error_description`, else its `error`.
  private messageOf(text: string): string | null {
    const refusal = this.json.parseText({ text, schema: restErrorSchema });
    return refusal?.message ?? refusal?.error_description ?? refusal?.error ?? null;
  }
}
