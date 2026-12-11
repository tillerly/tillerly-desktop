import { describe, expect, test } from 'vitest';
import { projectView } from '@/mocks/fixtures/workspace';
import { projectPlaceOf, selectedProjectOf } from './project-detail';

const CHECKOUT = projectView();
const WORKER = projectView({ id: 'project-worker', name: 'acme-worker' });

describe('selectedProjectOf', () => {
  test('Given the projects, when one is named in the URL, then it is the one configured; with none named, or one that is not there, the first; with no project, none', () => {
    expect(selectedProjectOf('project-worker', [CHECKOUT, WORKER])).toBe(WORKER);
    expect(selectedProjectOf(null, [CHECKOUT, WORKER])).toBe(CHECKOUT);
    expect(selectedProjectOf('project-gone', [CHECKOUT, WORKER])).toBe(CHECKOUT);
    expect(selectedProjectOf('project-worker', [])).toBeNull();
    expect(selectedProjectOf(null)).toBeNull();
  });
});

describe('projectPlaceOf', () => {
  test('Given a clone of the folder, one gone from it, and a repository of the code host, when where it is is said, then each is told apart', () => {
    expect(projectPlaceOf(CHECKOUT)).toBe('folder');
    expect(projectPlaceOf(projectView({ present: false }))).toBe('notInFolder');
    expect(projectPlaceOf(projectView({ path: null }))).toBe('codeHost');
  });
});
