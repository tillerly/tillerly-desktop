import { describe, expect, test } from 'vitest';
import { PromptRendererUtils } from '../../src/sessions/utils/prompt-renderer.utils';

// PromptRendererUtils.render, the Runner's own copy (D96): every placeholder replaced, an empty or
// unknown variable reported as missing, shell-like ${placeholders} left untouched.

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
