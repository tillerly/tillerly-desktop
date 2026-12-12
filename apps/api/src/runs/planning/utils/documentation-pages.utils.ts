import { Injectable } from '@nestjs/common';
import type { DocumentationPages } from '../planning.interface';
import type { DocumentationPagesKey } from '../planning.types';

// What a session on a repository is told of the pages its Documentation names, by the pages
// it has.
const SENTENCES: Record<DocumentationPagesKey, (pages: DocumentationPages) => string> = {
  'true:true': ({ adrLocation, domainLocation }) =>
    `The ADRs of this repository are the child pages of ${adrLocation}, listed in it; its domain model is ${domainLocation}.`,
  'true:false': ({ adrLocation }) =>
    `The ADRs of this repository are the child pages of ${adrLocation}, listed in it.`,
  'false:true': ({ domainLocation }) => `The domain model of this repository is ${domainLocation}.`,
  'false:false': () => 'This repository names no ADRs nor domain model.',
};

// The `{{documentationPages}}` sentence of a project session: where its repository's ADRs and
// domain model are, by the pages its Documentation names.
@Injectable()
export class DocumentationPagesUtils {
  // The {{documentationPages}} sentence of a repository: null is a repository with no Documentation.
  sentenceOf(pages: DocumentationPages | null): string {
    const adrLocation = pages?.adrLocation ?? null;
    const domainLocation = pages?.domainLocation ?? null;
    const key: DocumentationPagesKey = `${adrLocation !== null}:${domainLocation !== null}`;
    return SENTENCES[key]({ adrLocation, domainLocation });
  }
}
