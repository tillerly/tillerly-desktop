import { describe, expect, test } from 'vitest';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';

// `PromptRendererUtils`: `render` replaces every placeholder, spaced or not, reports an empty or
// unknown one missing once, and leaves `${…}` untouched; `placeholdersOf` reads each name once, in
// the order it first appears, none of `${shell}`, `{single}` or `{{1digit}}`, the same names the
// rendering reports missing with no variable.

const renderer = new PromptRendererUtils();

describe('PromptRendererUtils.render', () => {
  test('Given all the variables, when rendered, then every placeholder is replaced', () => {
    // when
    const result = renderer.render({
      template: 'Repo {{repoName}}, resolver {{ resolverNumber }} of {{resolverCount}}',
      variables: { repoName: 'svc', resolverNumber: 2, resolverCount: 3 },
    });

    // then
    expect(result).toEqual({ text: 'Repo svc, resolver 2 of 3', missing: [] });
  });

  test('Given an empty or unknown variable, when rendered, then it is reported as missing', () => {
    // when
    const result = renderer.render({
      template: '{{datadogService}} {{unknown}} {{unknown}}',
      variables: { datadogService: '' },
    });

    // then
    expect(result.missing).toEqual(['datadogService', 'unknown']);
  });

  test('Given shell-like ${placeholders}, when rendered, then they are left untouched', () => {
    expect(
      renderer.render({ template: '${lender_name} | {{repoName}}', variables: { repoName: 'svc' } })
        .text,
    ).toBe('${lender_name} | svc');
  });
});

describe('PromptRendererUtils.placeholdersOf', () => {
  test('Given a template naming placeholders several times, spaced or not, when they are read, then each comes once, in the order it first appears', () => {
    expect(
      renderer.placeholdersOf(
        '{{ resolverNumber }} of {{resolverCount}}: {{repoName}}, {{resolverNumber}} again',
      ),
    ).toEqual(['resolverNumber', 'resolverCount', 'repoName']);
  });

  test('Given what the rendering does not fill — ${shell}, {single}, {{1digit}} —, when they are read, then none is a placeholder', () => {
    expect(renderer.placeholdersOf('${lender_name} {single} {{1digit}} {{ }}')).toEqual([]);
  });

  test('Given a template, when its placeholders are read and it is rendered with none, then the two name the same', () => {
    const template = '{{ticketsGuide}} {{ repoPath }} {{ticketsGuide}} {{worktreesDir}}';

    expect(renderer.placeholdersOf(template)).toEqual(
      renderer.render({ template, variables: {} }).missing,
    );
  });
});

describe('PromptRendererUtils.variablesOf', () => {
  const renderer = new PromptRendererUtils();

  test('Given a session’s guides, its own variables and the paths left for its Runner, when they are joined, then each name is there once, a later set’s value over an earlier one’s', () => {
    expect(
      renderer.variablesOf([
        { ticketsGuide: 'the guide', repoName: 'from the guides' },
        { repoName: 'checkout', resolverNumber: 2 },
        { repoPath: '{{repoPath}}' },
      ]),
    ).toStrictEqual({
      ticketsGuide: 'the guide',
      repoName: 'checkout',
      resolverNumber: 2,
      repoPath: '{{repoPath}}',
    });
  });

  test('Given no set, when they are joined, then there is no variable', () => {
    expect(renderer.variablesOf([])).toStrictEqual({});
  });
});
