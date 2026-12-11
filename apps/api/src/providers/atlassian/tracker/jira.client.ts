import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import type { TtlEntry } from '../../../common/common.interface';
import { TtlCacheUtils } from '../../../common/utils/ttl-cache.utils';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import { SiteUrlUtils } from '../../../common/utils/site-url.utils';
import type {
  ClientConnection,
  VendorConnectionFailures,
  VendorFailures,
} from '../../../connectors/vendors/vendors.interface';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import type {
  SiteRef,
  TrackerComment,
  TrackerEpicSearch,
  TrackerSearch,
  TrackerSearchAnswer,
  TrackerSearchResult,
  TrackerTicketDetail,
  TrackerTicketRef,
} from '../../../connectors/trackers/trackers.interface';
import {
  TICKET_KEY_SLOT,
  TRACKER_MAX_EPICS,
  TRACKER_MAX_TICKETS,
} from '../../../connectors/trackers/trackers.constants';
import type {
  TrackerKind,
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
  TicketUrlTemplate,
} from '../../../connectors/trackers/trackers.types';
import { TicketTracker } from '../../../connectors/trackers/ticket-tracker.port';
import { JiraError } from './jira.errors';
import {
  ISSUE_FIELDS,
  JIRA_KEY_EXAMPLE,
  JIRA_PROJECT_KEY,
  JIRA_PROJECT_KEY_EXAMPLE,
  JIRA_LATEST_COMMENTS,
  JIRA_PAGE_SIZE,
  JIRA_REFUSALS,
  JIRA_REFUSED_STATUSES,
  JIRA_TICKET_PATH,
  NO_FIELD_IDS,
  SPRINT_FIELD_TTL_MS,
} from './jira.constants';
import type { IssueFields, JiraRequestOptions, SiteFieldIds } from './jira.interface';
import { JiraMapper } from './jira.mapper';
import {
  anyFieldSchema,
  commentsPageSchema,
  issueSchema,
  myselfSchema,
  searchPageSchema,
} from './jira.validators';
import { JiraJqlUtils } from './utils/jira-jql.utils';
import { JiraFieldsUtils } from './utils/jira-fields.utils';
import { JiraSprintsUtils } from './utils/jira-sprints.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';

// The TicketTracker adapter of Jira Cloud, read-only, with the credential of the Jira connector of
// the site: every Jira connector is a site, its URL. The Builder, Planning and the answer
// listener read the tickets through the port; JQL and status categories stay in here. The
// agents never use it. Everything Jira answers is parsed here, by a schema, before the rest of the
// service reads it.
@Injectable()
export class JiraClient extends TicketTracker {
  readonly kind: TrackerKind = 'jira';
  readonly keyExample = JIRA_KEY_EXAMPLE;
  readonly projectKeyPattern = JIRA_PROJECT_KEY;
  readonly projectKeyExample = JIRA_PROJECT_KEY_EXAMPLE;
  // Its 403 says the token cannot read a board or its tickets, not that the credential is wrong.
  override readonly refusedStatuses = JIRA_REFUSED_STATUSES;
  // The sprint and story points fields of each site, as last read.
  private readonly fieldIds = new Map<string, TtlEntry<Promise<SiteFieldIds>>>();
  // What Jira's failures say, in its words.
  private readonly failures: VendorFailures = {
    unreachable: (cause) => new JiraError(`Jira not reachable: ${cause}`),
    answered: ({ status, text }) => this.answeredError(status, text),
  };

  constructor(
    private readonly connections: VendorConnections,
    private readonly mapper: JiraMapper,
    private readonly sprints: JiraSprintsUtils,
    private readonly fields: JiraFieldsUtils,
    private readonly jql: JiraJqlUtils,
    private readonly sites: SiteUrlUtils,
    private readonly http: VendorHttpUtils,
    private readonly caches: TtlCacheUtils,
    private readonly optional: OptionalUtils,
  ) {
    super();
  }

  // --- TicketTracker ------------------------------------------------------------------------------

  async ticketsOf(
    owner: OwnerRef,
    { siteUrl, sources, includeDone }: TrackerSearch,
  ): Promise<TrackerSearchAnswer> {
    const query = this.jql.projectTicketsJql({ sources, includeDone });
    const { tickets, truncated } = await this.search(owner, query, siteUrl);
    // One query for every project: it is answered whole or refused whole.
    return { query, tickets, truncated, unread: [] };
  }

  // One page: the most recently updated open epics, the rest found by the words of their title.
  async epicsOf(
    owner: OwnerRef,
    { siteUrl, projectKeys, text }: TrackerEpicSearch,
  ): Promise<TrackerEpic[]> {
    const page = await this.request('rest/api/3/search/jql', searchPageSchema, {
      method: 'POST',
      body: {
        jql: this.jql.openEpicsJql({ projectKeys, text }),
        fields: ['summary'],
        maxResults: TRACKER_MAX_EPICS,
      },
      site: siteUrl,
      owner,
    });
    return page.issues.map((issue) => this.mapper.toEpic(issue));
  }

  ticket(owner: OwnerRef, { key, siteUrl }: TrackerTicketRef): Promise<TrackerTicket> {
    return this.getIssue(owner, key, siteUrl);
  }

  // A ticket with its description and story points: what a plan holds of a ticket it imports.
  async ticketDetail(
    owner: OwnerRef,
    { key, siteUrl }: TrackerTicketRef,
  ): Promise<TrackerTicketDetail> {
    const { fields, sprintField, storyPointsField } = await this.issueFields(owner, siteUrl);
    const detailFields = [...fields, 'description', storyPointsField].filter(Boolean).join(',');
    return this.mapper.toTicketDetail(
      await this.request(
        `rest/api/3/issue/${encodeURIComponent(key)}?fields=${detailFields}`,
        issueSchema,
        { site: siteUrl, owner },
      ),
      sprintField,
      storyPointsField,
    );
  }

  async latestComments(
    owner: OwnerRef,
    { key, siteUrl }: TrackerTicketRef,
  ): Promise<TrackerComment[]> {
    const params = new URLSearchParams({
      orderBy: '-created',
      maxResults: String(JIRA_LATEST_COMMENTS),
    });
    const page = await this.request(
      `rest/api/3/issue/${encodeURIComponent(key)}/comment?${params.toString()}`,
      commentsPageSchema,
      { site: siteUrl, owner },
    );
    return page.comments.map((comment) => this.mapper.toComment(comment));
  }

  // The account of the site's credential: "me" in the filters of the dashboard.
  async myself(owner: OwnerRef, { siteUrl }: SiteRef): Promise<TrackerAccount> {
    return this.mapper.toAccount(
      await this.request('rest/api/3/myself', myselfSchema, { site: siteUrl, owner }),
    );
  }

  // The test of one Jira connector, with its own credential and its own site.
  async checkAccess(owner: OwnerRef, connectorKey: string): Promise<string> {
    const me = this.mapper.toAccount(
      await this.request('rest/api/3/myself', myselfSchema, { connectorKey, owner }),
    );
    return `Can read Jira as ${me.name}`;
  }

  // A Jira key is a branch's segment as it is: fix/ABC-123.
  branchSegmentOf(key: string): string {
    return key;
  }

  // A ticket is at browse/<KEY> on its site: the whole key in one slot.
  ticketUrlTemplate(siteUrl: string): TicketUrlTemplate {
    return {
      template: `${siteUrl.replace(/\/+$/, '')}/${JIRA_TICKET_PATH}${TICKET_KEY_SLOT}`,
      keyPattern: null,
    };
  }

  // The first TRACKER_MAX_TICKETS tickets of the JQL; truncated when Jira has more.
  private async search(owner: OwnerRef, jql: string, site: string): Promise<TrackerSearchResult> {
    const { fields, sprintField } = await this.issueFields(owner, site);
    const tickets: TrackerTicket[] = [];
    let nextPageToken: string | undefined;
    do {
      const page = await this.request('rest/api/3/search/jql', searchPageSchema, {
        method: 'POST',
        body: {
          jql,
          fields,
          maxResults: JIRA_PAGE_SIZE,
          // The first page has none; the loop ends on an empty one.
          ...this.optional.presentFields({ nextPageToken }),
        },
        site,
        owner,
      });
      tickets.push(...page.issues.map((issue) => this.mapper.toTicket(issue, sprintField)));
      nextPageToken = page.isLast ? undefined : (page.nextPageToken ?? undefined);
    } while (nextPageToken && tickets.length < TRACKER_MAX_TICKETS);
    return { tickets, truncated: Boolean(nextPageToken) };
  }

  private async getIssue(owner: OwnerRef, key: string, site: string): Promise<TrackerTicket> {
    const { fields, sprintField } = await this.issueFields(owner, site);
    return this.mapper.toTicket(
      await this.request(
        `rest/api/3/issue/${encodeURIComponent(key)}?fields=${fields.join(',')}`,
        issueSchema,
        { site, owner },
      ),
      sprintField,
    );
  }

  // The fields read for every ticket, with the sprint field and the story points field of the site
  // (cached per site). Without Jira Software, or when the fields cannot be read, the tickets have no
  // sprints and no story points.
  private async issueFields(owner: OwnerRef, site: string | null): Promise<IssueFields> {
    const key = this.sites.keyOf(site);
    const { id: sprintField, storyPointsField } = await this.caches.kept(
      this.fieldIds,
      key,
      () => this.fieldIdsOf(owner, site, key),
      { ttlMs: SPRINT_FIELD_TTL_MS },
    );
    return {
      fields: sprintField ? [...ISSUE_FIELDS, sprintField] : ISSUE_FIELDS,
      sprintField,
      storyPointsField,
    };
  }

  // The fields of the site found by their meaning; when they cannot be read, the ones read last —
  // none the first time —, read again at the next ticket.
  private fieldIdsOf(owner: OwnerRef, site: string | null, key: string): Promise<SiteFieldIds> {
    const last = this.caches.lastOf(this.fieldIds, key) ?? Promise.resolve(NO_FIELD_IDS);
    return this.request('rest/api/3/field', anyFieldSchema, { site, owner }).then(
      (fields) => ({
        id: this.sprints.sprintFieldOf(fields),
        storyPointsField: this.fields.storyPointsFieldOf(fields),
      }),
      () => this.caches.keep(this.fieldIds, key, last, { ttlMs: 0 }),
    );
  }

  private async request<T extends z.ZodType>(
    path: string,
    schema: T,
    { method = 'GET', body, site = null, connectorKey, owner }: JiraRequestOptions,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection(owner, site, connectorKey);
    return this.http.json({
      url: `${baseUrl}/${path}`,
      method,
      headers,
      body,
      schema,
      failures: this.failures,
    });
  }

  private answeredError(status: number, text: string): JiraError {
    const detail = text.match(/"errorMessages":\["([^"]+)"/)?.[1] ?? '';
    return new JiraError(
      JIRA_REFUSALS.get(status) ?? `Jira answered ${status}${detail ? `: ${detail}` : ''}`,
      status,
    );
  }

  // The connector of the site, or the one named, for its test; its URL is the site it reads.
  private async connection(
    owner: OwnerRef,
    site: string | null,
    connectorKey: string | undefined,
  ): Promise<ClientConnection> {
    const failures = this.connectionFailuresOf(site);
    const { name, url, headers } = await (connectorKey
      ? this.connections.forUse(owner, connectorKey, failures)
      : this.connections.forSite(owner, { tracker: this.kind, siteUrl: site }, failures));
    const baseUrl = url?.trim();
    if (!baseUrl) {
      throw new JiraError(`${name} has no site URL: set its Site URL on the Connectors page`);
    }
    return { baseUrl: baseUrl.replace(/\/+$/, ''), headers };
  }

  // How Jira refuses a connection it cannot use, in its words.
  private connectionFailuresOf(site: string | null): VendorConnectionFailures {
    return {
      notFound: () =>
        new JiraError(
          `No Jira connector has ${site ?? 'this site'} as its site: set the Site URL of its connector on the Connectors page`,
        ),
      noCredential: (name) =>
        new JiraError(`${name} has no credential: add one on the Connectors page of the dashboard`),
      expired: ({ name, on }) =>
        new JiraError(
          `The credential of ${name} expired on ${on}: renew it on the Connectors page`,
        ),
    };
  }
}
