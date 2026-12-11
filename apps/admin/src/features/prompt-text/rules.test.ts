import { describe, expect, test } from 'vitest';
import { actorsNameOf, PROMPT_ACTORS } from './actors';
import { blockPlaceholdersOf, placeholderSpecOf, placeholderTitleOf } from './placeholders';

// A block's text in the control panel: its actors' words, and the placeholders the package's
// editor marks by the panel's spec (D178).

describe('the actors', () => {
  test('Given the API’s order, then the four actors; any of several said with or', () => {
    expect(PROMPT_ACTORS).toEqual(['triage', 'resolver', 'planner', 'publisher']);
    expect(actorsNameOf(['triage', 'planner'])).toBe('Triage or Planner');
  });
});

describe('placeholderSpecOf', () => {
  test('Given a block for the Resolver, then repoName is known by its meaning and planTitle is not filled for it', () => {
    const known = blockPlaceholdersOf(['resolver']);
    const spec = placeholderSpecOf(known);

    expect(spec.isKnown('repoName')).toBe(true);
    expect(spec.titleOf('repoName')).toBe('the repository’s name, in every session');
    expect(spec.isKnown('planTitle')).toBe(false);
    expect(placeholderTitleOf(known, 'planTitle')).toBe('Not filled for the Resolver');
  });

  test('Given a block for the Resolver and the Planner, then the names of both are offered, each once', () => {
    const names = blockPlaceholdersOf(['resolver', 'planner']).names;

    expect(names).toContain('planTitle');
    expect(names).toContain('repoName');
    expect(new Set(names).size).toBe(names.length);
  });
});
