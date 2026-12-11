import type { TrackerSource } from '../../../connectors/trackers/trackers.interface';
import type { JiraMethod } from './jira.types';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';

// The fields read for every ticket, with the sprint field of the site when it has one, and the
// field of its story points.
export interface IssueFields {
  fields: string[];
  sprintField: string | null;
  storyPointsField: string | null;
}

export interface JiraRequestOptions {
  method?: JiraMethod;
  body?: object;
  // The site of the project the request is about; null: the site of the built-in connector.
  site?: string | null;
  // The connector to use, for its own test; otherwise the connector of the site.
  connectorKey?: string;
  // The member whose connector, and credential, reads (D31).
  owner: OwnerRef;
}

// The fields of a site found by their meaning: its sprint field, and the field of its story points.
export interface SiteFieldIds {
  id: string | null;
  storyPointsField: string | null;
}

// The open epics of the projects of one site, narrowed by the words of their title.
export interface OpenEpicsJqlInput {
  projectKeys: string[];
  text: string;
}

// The tickets of the projects read on one site.
export interface ProjectTicketsJqlInput {
  sources: TrackerSource[];
  includeDone: boolean;
}
