import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { assertFound, assertNoRefusal } from '../../../common/assert';
import {
  GITLAB_CONNECTOR_KEY,
  GITLAB_DEFAULT_API_URL,
  GITLAB_GRAPHQL_PATH,
  GITLAB_NEXT_PAGE_HEADER,
  GITLAB_REST_PATH,
  GITLAB_TRAILING_SLASHES,
} from '../gitlab.constants';
import type { GitLabErrorKind, GitLabPage, GitLabQuery } from '../gitlab.interface';
import { graphQlAnswerSchema } from '../gitlab.validators';
import { GitLabFailureUtils } from './gitlab-failure.utils';
import type {
  ClientConnection,
  VendorConnectionFailures,
  VendorFailures,
} from '../../../connectors/vendors/vendors.interface';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';

// GitLab's REST API with the member's one token, for every port GitLab fills: each
// adapter sends its reads through it, refused as its own kind of error.
@Injectable()
export class GitLabApiUtils {
  constructor(
    private readonly connections: VendorConnections,
    private readonly http: VendorHttpUtils,
    private readonly failures: GitLabFailureUtils,
  ) {}

  // A read of a path under the API's URL (`projects/<id>/merge_requests?…`), parsed by its schema.
  async get<T extends z.ZodType>(
    owner: OwnerRef,
    path: string,
    schema: T,
    kind: GitLabErrorKind,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection(owner, kind);
    return this.http.json({
      url: `${baseUrl}/${path}`,
      headers,
      schema,
      failures: this.answerFailures(kind),
    });
  }

  // One page of a list, and the page after it: GitLab names it in a header of its answer, and none
  // when the list ends there — so a read knows whether GitLab has more without reading it.
  async page<T extends z.ZodType>(
    owner: OwnerRef,
    path: string,
    schema: T,
    kind: GitLabErrorKind,
  ): Promise<GitLabPage<z.infer<T>>> {
    const { baseUrl, headers } = await this.connection(owner, kind);
    const answer = await this.http.jsonAnswer({
      url: `${baseUrl}/${path}`,
      headers,
      schema,
      failures: this.answerFailures(kind),
    });
    return { items: answer.body, next: this.nextPageOf(answer.headers) };
  }

  // The data of a GraphQL query, at the GraphQL API beside the REST API's URL: any error
  // refuses it, in GitLab's words, and so does an answer with no data. Only the group's epics are
  // read so.
  async query<T extends z.ZodType>(
    owner: OwnerRef,
    { query, variables }: GitLabQuery,
    schema: T,
    kind: GitLabErrorKind,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection(owner, kind);
    const { data, errors } = await this.http.json({
      url: this.graphQlUrlOf(baseUrl, kind),
      method: 'POST',
      headers,
      body: { query, variables },
      schema: graphQlAnswerSchema(schema),
      failures: this.answerFailures(kind),
    });
    assertNoRefusal(errors.length > 0 ? this.failures.refusedQuery(kind, errors) : null);
    return assertFound(data, () => this.failures.refusedQuery(kind, errors));
  }

  // The GraphQL API's URL, beside the REST API's: the same address, its `/api/v4` replaced. A URL
  // that does not end with it names no GraphQL API, and is refused rather than asked as it is.
  private graphQlUrlOf(baseUrl: string, kind: GitLabErrorKind): string {
    const rest = assertFound(GITLAB_REST_PATH.exec(baseUrl), () =>
      kind.of(`GitLab's API URL must end with /api/v4 to read its epics: ${baseUrl}`),
    );
    return `${baseUrl.slice(0, rest.index)}${GITLAB_GRAPHQL_PATH}`;
  }

  // The page after the one answered, from GitLab's header; null when it names none.
  private nextPageOf(headers: Headers): number | null {
    const next = Number(headers.get(GITLAB_NEXT_PAGE_HEADER));
    return Number.isInteger(next) && next > 0 ? next : null;
  }

  // A project's slug as GitLab's API takes it in a path: its whole path, encoded as one segment.
  projectIdOf(slug: string): string {
    return encodeURIComponent(slug);
  }

  private answerFailures(kind: GitLabErrorKind): VendorFailures {
    return {
      unreachable: (cause) => kind.of(`GitLab API not reachable: ${cause}`),
      answered: ({ status, text, headers }) => this.failures.answered(kind, status, text, headers),
    };
  }

  // How GitLab refuses a connection it cannot use: no connector or no credential is one answer.
  private connectionFailures(kind: GitLabErrorKind): VendorConnectionFailures {
    const noToken = () =>
      kind.of('GitLab has no token: add one on the Connectors page of the dashboard');
    return {
      notFound: noToken,
      noCredential: noToken,
      expired: ({ on }) =>
        kind.of(`The GitLab token expired on ${on}: renew it on the Connectors page`),
    };
  }

  // The connector of the member whose token reads (D31): one GitLab connector per member.
  private async connection(owner: OwnerRef, kind: GitLabErrorKind): Promise<ClientConnection> {
    const { url, headers } = await this.connections.forUse(
      owner,
      GITLAB_CONNECTOR_KEY,
      this.connectionFailures(kind),
    );
    return {
      baseUrl: (url ?? GITLAB_DEFAULT_API_URL).replace(GITLAB_TRAILING_SLASHES, ''),
      headers,
    };
  }
}
