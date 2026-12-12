import { describe, expect, test } from 'vitest';
import { DocumentationPagesUtils } from '../../src/runs/planning/utils/documentation-pages.utils';

// `DocumentationPagesUtils.sentenceOf`: the `{{documentationPages}}` sentence of a repository whose
// Documentation names both pages, the ADRs' index only, the domain model only, none, and of a
// repository with no Documentation.

const pages = new DocumentationPagesUtils();

const ADRS = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/43/Decisions';
const DOMAIN = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/44/Domain+model';

describe('DocumentationPagesUtils.sentenceOf: what a session is told of its repository’s pages', () => {
  test.each([
    [
      'both pages',
      { adrLocation: ADRS, domainLocation: DOMAIN },
      `The ADRs of this repository are the child pages of ${ADRS}, listed in it; its domain model is ${DOMAIN}.`,
    ],
    [
      'the ADRs’ index only',
      { adrLocation: ADRS, domainLocation: null },
      `The ADRs of this repository are the child pages of ${ADRS}, listed in it.`,
    ],
    [
      'the domain model only',
      { adrLocation: null, domainLocation: DOMAIN },
      `The domain model of this repository is ${DOMAIN}.`,
    ],
    [
      'no page',
      { adrLocation: null, domainLocation: null },
      'This repository names no ADRs nor domain model.',
    ],
    ['no Documentation', null, 'This repository names no ADRs nor domain model.'],
  ])(
    'Given a repository with %s, when its sentence is built, then it names only what it has',
    (_, given, sentence) => {
      expect(pages.sentenceOf(given)).toBe(sentence);
    },
  );
});
