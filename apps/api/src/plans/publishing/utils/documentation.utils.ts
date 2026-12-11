import { Injectable } from '@nestjs/common';
import type { ProjectRecord } from '../../../projects/projects.interface';
import type {
  DocumentationDrafts,
  PublishesInInput,
  PublishDocumentation,
} from '../publishing.interface';
import type { DocumentationLeftOut } from '../../plans.types';

// Where a plan publishes its ADRs and domain terms: on the Documentation of one of its
// repositories. Planning's own rule: the view of a plan, Publish's refusals and the publisher's
// payload read it here, and Publish stores what it resolved on the plan, which the publisher's
// session then reads (documentationProjectId).
@Injectable()
export class DocumentationUtils {
  // The repository the human chose, when it is one of the plan's; else the first of the plan's
  // repositories, in its order, that has a Documentation connector; else none.
  publishesIn({ repositories, chosenId }: PublishesInInput): ProjectRecord | null {
    return (
      repositories.find((repository) => repository.id === chosenId) ??
      repositories.find((repository) => repository.connectors.documentation !== null) ??
      null
    );
  }

  // That repository and its two pages, each null for none.
  pagesOf(repository: ProjectRecord | null): PublishDocumentation {
    const pages = repository?.connectors.documentation;
    return {
      projectName: repository?.name ?? null,
      adrLocation: pages?.adrLocation ?? null,
      domainLocation: pages?.domainLocation ?? null,
    };
  }

  // The ADRs the repository's Documentation has an index for: all of them, or none. Publish leaves
  // the others out, and the plan is published without them.
  adrsPlaced<T>(adrs: readonly T[], repository: ProjectRecord | null): T[] {
    const placed = this.pagesOf(repository).adrLocation !== null;
    return adrs.filter(() => placed);
  }

  // The domain terms its Documentation has a domain model page for: all of them, or none.
  termsPlaced<T>(domainTerms: readonly T[], repository: ProjectRecord | null): T[] {
    const placed = this.pagesOf(repository).domainLocation !== null;
    return domainTerms.filter(() => placed);
  }

  // What Publish leaves out: the ADRs and terms not published yet that have no page.
  leftOut(drafts: DocumentationDrafts, repository: ProjectRecord | null): DocumentationLeftOut {
    const unpublishedAdrs = drafts.adrs.filter((adr) => !adr.pageUrl);
    const unpublishedTerms = drafts.domainTerms.filter((term) => !term.publishedAt);
    return {
      adrs: unpublishedAdrs.length - this.adrsPlaced(unpublishedAdrs, repository).length,
      domainTerms: unpublishedTerms.length - this.termsPlaced(unpublishedTerms, repository).length,
    };
  }
}
