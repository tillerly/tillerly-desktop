import type { ProjectRecord } from '../../projects/projects.interface';
import type {
  PlanAdrRecord,
  PlanDomainTermRecord,
  PlanOfTenant,
  PlanRecord,
} from '../plans.interface';
import type { PlanStatus, PlanTicketOrigin, Priority } from '../plans.types';
import type { PublishItem } from './publishing.types';

// The repositories of a plan, in its order, and the one the human chose to publish on (null: none).
export interface PublishesInInput {
  repositories: readonly ProjectRecord[];
  chosenId: string | null;
}

// Publish starts: the plan, and the repository whose Documentation it resolved (publishesIn), which
// the plan keeps as its own choice; null when none of its repositories has a Documentation.
export interface PublishingStart {
  planId: string;
  documentationProjectId: string | null;
}

// What Publish reads before it starts the publisher: the plan, the repository it publishes on,
// whether a planner turn is still answering, and whether the human agreed to leave out the ADRs and
// terms that repository's Documentation has no page for.
export interface PublishStartFacts {
  plan: PlanRecord;
  publishesIn: ProjectRecord | null;
  plannerAnswering: boolean;
  withoutDocumentation: boolean;
}

// The drafts of a plan its Documentation receives, as far as what Publish leaves out is concerned.
export interface DocumentationDrafts {
  adrs: readonly Pick<PlanAdrRecord, 'pageUrl'>[];
  domainTerms: readonly Pick<PlanDomainTermRecord, 'publishedAt'>[];
}

export interface TicketSummaryInput {
  origin: PlanTicketOrigin;
  repoName: string;
  codeHostRepo: string | null;
  impactedService: string;
  position: number;
  title: string;
}

// What the publisher needs, computed here so that it only copies: the Jira summaries, the labels,
// the fields, the links, the dates.
export interface PublishPayload {
  plan: {
    id: string;
    title: string;
    summary: string | null;
    // A new epic gets no label: the plans' tickets carry the planned label and their projects'.
    epic: {
      key: string | null;
      createNew: boolean;
      ticketProjectKey: string;
      siteUrl: string | null;
      labels: string[];
    };
  };
  // Where the ADRs and the domain terms go: the Documentation of the repository the plan publishes
  // on. `adrs` and `domainTerms` list only the drafts it has a page for: Publish left the others
  // out, as the human agreed (withoutDocumentation).
  documentation: PublishDocumentation;
  tickets: PublishTicket[];
  adrs: {
    id: string;
    published: boolean;
    pageUrl: string | null;
    title: string;
    tags: string[];
    body: string;
    date: string;
    ticketKeys: string[];
  }[];
  domainTerms: { id: string; published: boolean; term: string; definition: string }[];
}

export interface PublishTicket {
  id: string;
  position: number;
  published: boolean;
  // Published, then edited in the plan: update it on Jira.
  changed: boolean;
  ticketKey: string | null;
  ticketProjectKey: string;
  // The site of the tracker of its project's Tickets: where the publisher creates it.
  siteUrl: string | null;
  issueType: string;
  summary: string;
  description: string;
  labels: string[];
  components: string[];
  priority: Priority;
  storyPoints: number;
  blockedBy: { id: string; position: number; ticketKey: string | null }[];
}

// What the publisher records, on the plan of its run, in the run owner's organization.
export interface PublishRecord extends PlanOfTenant {
  item: PublishItem;
  id?: string;
  key?: string;
  url?: string;
  pageId?: string;
}

export interface PublishErrorRecord extends PlanOfTenant {
  // The publisher's session: an error of the epic is its message in the conversation.
  runId: string;
  item: PublishItem;
  id?: string;
  message: string;
}

export interface PublishingOutcome {
  status: PlanStatus;
  publishedAt: Date | null;
}

// The Confluence page an ADR was published as.
export interface PublishedPage {
  url: string;
  pageId: string | null;
}

// The Documentation a plan publishes on: its repository, the index of its ADRs (whose child pages
// they are) and its domain model page; each null for none.
export interface PublishDocumentation {
  projectName: string | null;
  adrLocation: string | null;
  domainLocation: string | null;
}
