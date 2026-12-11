import { NotFoundError, RejectedError } from '../../common/domain-error';

export class NothingToPublish extends RejectedError {
  readonly code = 'NOTHING_TO_PUBLISH';

  constructor() {
    super('The plan has no ticket to publish');
  }
}

// A plan publishes its ADRs and domain terms on the Documentation of one of its repositories:
// an ADR needs that repository's ADRs' index, a term its domain model page. The message names the
// repository and the page, or says none of the plan's repositories has a Documentation.
export class DocumentationPageNotSet extends RejectedError {
  readonly code = 'DOCUMENTATION_PAGE_NOT_SET';
}

export class PublishItemNeeds extends RejectedError {
  readonly code = 'PUBLISH_ITEM_INCOMPLETE';
}

export class PublishedDraftNotFound extends NotFoundError {
  readonly code = 'PUBLISHED_DRAFT_NOT_FOUND';

  constructor(item: string, id: string) {
    super(`No ${item} draft ${id} in this plan`);
  }
}

export class PlannerStillAnswering extends RejectedError {
  readonly code = 'PLANNER_STILL_ANSWERING';

  constructor() {
    super('The planner is still answering: publish once it is done');
  }
}
