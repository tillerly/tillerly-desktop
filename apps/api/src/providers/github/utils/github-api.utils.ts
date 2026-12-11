import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { GITHUB_CONNECTOR_KEY, GITHUB_DEFAULT_API_URL } from '../github.constants';
import type { GitHubErrorKind, GitHubQuery, GraphQlRead } from '../github.interface';
import { graphQlAnswerSchema } from '../github.validators';
import { GitHubFailureUtils } from './github-failure.utils';
import type {
  ClientConnection,
  VendorConnectionFailures,
  VendorFailures,
} from '../../../connectors/vendors/vendors.interface';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';

// GitHub's API with the member's one token, for every port GitHub fills: the code host's and the
// tracker's adapters send their GraphQL queries through it, the CI provider's its REST reads, each
// refused as its own kind of error.
@Injectable()
export class GitHubApiUtils {
  constructor(
    private readonly connections: VendorConnections,
    private readonly http: VendorHttpUtils,
    private readonly failures: GitHubFailureUtils,
  ) {}

  // The data of a query that must be answered whole: any error refuses it, in GitHub's words.
  async read<T extends z.ZodType>(
    owner: OwnerRef,
    query: GitHubQuery,
    schema: T,
    kind: GitHubErrorKind,
  ): Promise<z.infer<T>> {
    const { data, errors } = await this.query(owner, query, schema, kind);
    if (!data || errors.length > 0) {
      throw this.failures.ofErrors(kind, errors);
    }
    return data;
  }

  // A query's data and its errors, both: a read of several repositories keeps the data of those that
  // answered.
  async query<T extends z.ZodType>(
    owner: OwnerRef,
    { query, variables }: GitHubQuery,
    schema: T,
    kind: GitHubErrorKind,
  ): Promise<GraphQlRead<z.infer<T>>> {
    const { baseUrl, headers } = await this.connection(owner, kind);
    const answer = await this.http.json({
      url: `${baseUrl}/graphql`,
      method: 'POST',
      headers,
      body: { query, variables },
      schema: graphQlAnswerSchema(schema),
      failures: this.answerFailures(kind),
    });
    return { data: answer.data ?? null, errors: answer.errors ?? [] };
  }

  // A REST read of a path under the API's URL (`repos/<owner>/<name>/actions/runs?…`), parsed by its
  // schema.
  async get<T extends z.ZodType>(
    owner: OwnerRef,
    path: string,
    schema: T,
    kind: GitHubErrorKind,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection(owner, kind);
    return this.http.json({
      url: `${baseUrl}/${path}`,
      headers,
      schema,
      failures: this.answerFailures(kind),
    });
  }

  private answerFailures(kind: GitHubErrorKind): VendorFailures {
    return {
      unreachable: (cause) => kind.of(`GitHub API not reachable: ${cause}`),
      answered: ({ status, text, headers }) => this.failures.answered(kind, status, text, headers),
    };
  }

  // How GitHub refuses a connection it cannot use: no connector or no credential is one answer.
  private connectionFailures(kind: GitHubErrorKind): VendorConnectionFailures {
    const noToken = () =>
      kind.of('GitHub has no token: add one on the Connectors page of the dashboard');
    return {
      notFound: noToken,
      noCredential: noToken,
      expired: ({ on }) =>
        kind.of(`The GitHub token expired on ${on}: renew it on the Connectors page`),
    };
  }

  // The connector of the member whose token reads (D31): one GitHub connector per member.
  private async connection(owner: OwnerRef, kind: GitHubErrorKind): Promise<ClientConnection> {
    const { url, headers } = await this.connections.forUse(
      owner,
      GITHUB_CONNECTOR_KEY,
      this.connectionFailures(kind),
    );
    return { baseUrl: (url ?? GITHUB_DEFAULT_API_URL).replace(/\/+$/, ''), headers };
  }
}
