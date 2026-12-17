import { describe, expect, test } from 'vitest';
import { PromptRendererUtils } from '../../src/sessions/utils/prompt-renderer.utils';

// PromptRendererUtils.render, the Runner's own copy (D96): every placeholder this machine has a value
// for replaced; a name it has none for — what a member or a ticket wrote — and shell-like
// ${placeholders} left as written.

const renderer = new PromptRendererUtils();

describe('PromptRendererUtils.render', () => {
  test('Given all the variables, when rendered, then every placeholder is replaced', () => {
    expect(
      renderer.render({
        template: 'Repo {{repoPath}}, worktrees {{ worktreesDir }}, slot {{slot}}',
        variables: { repoPath: '/repos/svc', worktreesDir: '/repos/svc.tickets/slot-1', slot: 0 },
      }),
    ).toBe('Repo /repos/svc, worktrees /repos/svc.tickets/slot-1, slot 0');
  });

  test('Given a name with no value or an empty one, a property of every object included, when rendered, then it stays as its writer wrote it', () => {
    expect(
      renderer.render({
        template: '{{repoPath}}: the template prints {{ customer }}, {{constructor}} and {{empty}}',
        variables: { repoPath: '/repos/svc', empty: '' },
      }),
    ).toBe('/repos/svc: the template prints {{ customer }}, {{constructor}} and {{empty}}');
  });

  test('Given shell-like ${placeholders}, when rendered, then they are left untouched', () => {
    expect(
      renderer.render({
        template: '${lender_name} | {{repoName}}',
        variables: { repoName: 'svc' },
      }),
    ).toBe('${lender_name} | svc');
  });
});
