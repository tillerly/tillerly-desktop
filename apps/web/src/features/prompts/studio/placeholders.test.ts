import { describe, expect, test } from 'vitest';
import {
  blockPlaceholdersOf,
  isKnown,
  meaningOf,
  placeholderSpecOf,
  placeholderTitleOf,
  unknownPlaceholdersOf,
} from './placeholders';

// The placeholders of a prompt, the Studio's own part of them (D178): which its actors fill, what each
// means in its words, and the spec the package's editor marks and offers them by.

const RESOLVER = blockPlaceholdersOf(['resolver']);

describe('the placeholders of a text', () => {
  test('Given the Resolver, then repoName is filled and planTitle, the Planner’s, is not', () => {
    expect(isKnown(RESOLVER, 'repoName')).toBe(true);
    expect(isKnown(RESOLVER, 'planTitle')).toBe(false);
  });

  test('Given a plan’s repositoryPath<n>, then the Planner fills any of them, by its pattern', () => {
    const planner = blockPlaceholdersOf(['planner']);

    expect(isKnown(planner, 'repositoryPath3')).toBe(true);
    expect(meaningOf('repositoryPath3')).toBe('the folder of one of the plan’s repositories');
  });

  test('Given a text, then the names its actor never fills are listed once, in their order', () => {
    expect(
      unknownPlaceholdersOf('{{planTitle}} {{repoName}} {{nothing}} {{planTitle}}', RESOLVER),
    ).toEqual(['planTitle', 'nothing']);
  });

  test('Given a name, then its hover is its meaning, or that the actor does not fill it', () => {
    expect(placeholderTitleOf(RESOLVER, 'repoName')).toBe(
      'the repository’s name, in every session',
    );
    expect(placeholderTitleOf(RESOLVER, 'planTitle')).toBe('Not filled for the Resolver');
  });
});

describe('placeholderSpecOf', () => {
  test('Given the Resolver, then the spec offers its names and says which are known, by the API’s pattern', () => {
    const spec = placeholderSpecOf(RESOLVER);

    expect(spec.names).toEqual(RESOLVER.names);
    expect(spec.isKnown('repoName')).toBe(true);
    expect(spec.isKnown('planTitle')).toBe(false);
    expect(spec.titleOf('planTitle')).toBe('Not filled for the Resolver');
    expect(spec.meaningOf('repoName')).toBe('the repository’s name, in every session');
    expect(new RegExp(spec.pattern).exec('{{ repoName }}')?.[1]).toBe('repoName');
  });
});
