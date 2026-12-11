import { Injectable } from '@nestjs/common';
import {
  GITHUB_ERROR_STATUSES,
  GITHUB_NOT_FOUND_STATUS,
  GITHUB_QUERY_REFUSED_STATUS,
  GITHUB_RATE_LIMIT_STATUS,
  GITHUB_RATE_LIMITED,
} from '../github.constants';
import type { GitHubErrorKind } from '../github.interface';
import type { GitHubGraphQlError } from '../github.types';
import { restErrorSchema } from '../github.validators';
import type { VendorError } from '../../../connectors/connectors.errors';
import { JsonUtils } from '../../../common/utils/json.utils';

const SECOND_MS = 1000;

// What GitHub's failures say, in its words, as the error of the port that read (GitHubErrorKind: the
// code host's, the tracker's). A rate limit reached is "try again at its reset", never a token
// refused: it answers 403 or 429 with no request left, or a GraphQL error of its type.
@Injectable()
export class GitHubFailureUtils {
  constructor(private readonly json: JsonUtils) {}

  // A status that is not a success, from its headers and its body.
  answered(kind: GitHubErrorKind, status: number, text: string, headers: Headers): VendorError {
    return this.isRateLimited(status, headers)
      ? this.rateLimited(kind, this.resetOf(headers))
      : kind.of(this.reasonOf(status, this.messageOf(text)), status);
  }

  // The errors of a GraphQL answer, or of one repository of it, said with the status of the first one's
  // type: a rate limit as such.
  ofErrors(kind: GitHubErrorKind, errors: readonly GitHubGraphQlError[]): VendorError {
    return this.isRateLimitedBy(errors)
      ? this.rateLimited(kind, null)
      : kind.of(
          `GitHub refused the query: ${errors.map((error) => error.message).join('; ')}`,
          GITHUB_ERROR_STATUSES[errors[0]?.type ?? ''] ?? GITHUB_QUERY_REFUSED_STATUS,
        );
  }

  isRateLimitedBy(errors: readonly GitHubGraphQlError[]): boolean {
    return errors.some((error) => error.type === GITHUB_RATE_LIMITED);
  }

  // A repository, a pull request, a commit or an issue GitHub does not show the token.
  notShown(kind: GitHubErrorKind, what: string): VendorError {
    return kind.of(
      `GitHub does not show ${what} to the token: check the repositories it may read`,
      GITHUB_NOT_FOUND_STATUS,
    );
  }

  private rateLimited(kind: GitHubErrorKind, reset: Date | null): VendorError {
    const when = reset ? `after ${reset.toISOString()}` : 'in an hour';
    return kind.of(`GitHub's rate limit is reached: try again ${when}`, GITHUB_RATE_LIMIT_STATUS);
  }

  private isRateLimited(status: number, headers: Headers): boolean {
    return (
      (status === 403 || status === GITHUB_RATE_LIMIT_STATUS) &&
      (headers.get('x-ratelimit-remaining') === '0' || headers.has('retry-after'))
    );
  }

  // When the limit resets: after `retry-after` seconds, else at `x-ratelimit-reset` (seconds since the
  // epoch); null when neither says.
  private resetOf(headers: Headers): Date | null {
    return (
      this.dateOf(headers.get('retry-after'), (seconds) => Date.now() + seconds * SECOND_MS) ??
      this.dateOf(headers.get('x-ratelimit-reset'), (seconds) => seconds * SECOND_MS)
    );
  }

  private dateOf(header: string | null, toMs: (seconds: number) => number): Date | null {
    const date = new Date(toMs(Number(header ?? Number.NaN)));
    return Number.isFinite(date.getTime()) ? date : null;
  }

  private reasonOf(status: number, message: string | null): string {
    const answered: Readonly<Record<number, string>> = {
      401: 'GitHub refused the token (401): it is wrong, expired or revoked',
      403: `GitHub refused the request (403): ${message ?? 'the token lacks a permission'}`,
    };
    return answered[status] ?? `GitHub answered ${status}${message ? `: ${message}` : ''}`;
  }

  private messageOf(text: string): string | null {
    return this.json.parseText({ text, schema: restErrorSchema })?.message ?? null;
  }
}
