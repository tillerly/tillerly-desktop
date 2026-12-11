import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import type { RepositoryPullRequests } from '../../src/connectors/code-hosts/code-hosts.interface';
import { VendorError } from '../../src/connectors/connectors.errors';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// A code host stand-in that reads the open pull requests of several repositories one at a time, as
// Bitbucket does: each from its listOpenPullRequests, a failure its repository's own but one
// of the whole read — a vendor's error with no status, or a 401 —, which is thrown. Each method the
// loops call is the one the test gave, named; one it did not give is not there.
export const readingOneByOne = (
  host: Partial<CodeHost>,
  connectorKey = host.connectorKey,
): CodeHost =>
  ({
    connectorKey,
    currentAccountIds: host.currentAccountIds,
    listOpenPullRequests: host.listOpenPullRequests,
    listPullRequestsOfBranch: host.listPullRequestsOfBranch,
    getPullRequest: host.getPullRequest,
    listComments: host.listComments,
    newestCursor: host.newestCursor,
    listOpenPullRequestsOf: async (owner: OwnerRef, repos: readonly string[]) => {
      const reads: RepositoryPullRequests[] = [];
      for (const repo of repos) {
        reads.push(
          await (host.listOpenPullRequests?.(owner, repo) ?? Promise.resolve([])).then(
            (pullRequests) => ({ repo, pullRequests, failure: null }),
            (failure: Error) => {
              if (
                failure instanceof VendorError &&
                (failure.status === undefined || failure.status === 401)
              ) {
                throw failure;
              }
              return { repo, pullRequests: [], failure };
            },
          ),
        );
      }
      return reads;
    },
  }) as CodeHost;
