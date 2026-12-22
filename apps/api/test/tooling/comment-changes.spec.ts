import { describe, expect, test } from 'vitest';
import { movesCommentsAlone } from '../../../../scripts/comment-changes.mjs';

// A source whose comments alone moved (scripts/comment-changes.mjs): the documents' check asks
// nothing of its nodes then. Any change of the code, its layout included, asks, as before.

const PATH = 'apps/api/src/members/members.service.ts';

const BEFORE = [
  '/**',
  ' * The members of an organization.',
  ' */',
  'export class MembersService {',
  '  // Every member, oldest first.',
  '  list(): string[] {',
  "    return ['ada'];",
  '  }',
  '}',
  '',
].join('\n');

describe('A change of comments alone', () => {
  test('Given a block comment, a line comment and a blank line changed, when the change is read, then it moved comments alone', () => {
    const after = BEFORE.replace('The members of an organization.', 'The members, by organization.')
      .replace('// Every member, oldest first.', '// Every member,\n  // the oldest first.\n')
      .concat('\n');

    expect(movesCommentsAlone(PATH, BEFORE, after)).toBe(true);
  });

  test.each([
    ['a line of code', BEFORE.replace("['ada']", "['ada', 'grace']")],
    [
      'a line of code commented out',
      BEFORE.replace("    return ['ada'];", "    // return ['ada'];"),
    ],
    [
      'a comment opened over code',
      BEFORE.replace('  list(): string[] {', '  /*\n  list(): string[] {').replace(
        "    return ['ada'];\n  }",
        "    return ['ada'];\n  }\n  */",
      ),
    ],
    ['the layout of a line', BEFORE.replace("return ['ada'];", "return [\n      'ada',\n    ];")],
    ['a comment at the end of a line of code', BEFORE.replace("['ada'];", "['ada']; // the first")],
  ])('Given %s changed, when the change is read, then it moved more than comments', (_, after) => {
    expect(movesCommentsAlone(PATH, BEFORE, after)).toBe(false);
  });

  test('Given a file the change added, or one the compiler does not read, when the change is read, then it moved more than comments', () => {
    expect(movesCommentsAlone(PATH, null, BEFORE)).toBe(false);
    expect(movesCommentsAlone('compose.yaml', '# a\nservices: {}\n', '# b\nservices: {}\n')).toBe(
      false,
    );
  });

  test('Given a dashboard component whose comment changed, when the change is read, then it moved comments alone', () => {
    const before = '// A greeting.\nexport const Hello = () => <p>hello</p>;\n';
    const after = '// The greeting of the home page.\nexport const Hello = () => <p>hello</p>;\n';

    expect(movesCommentsAlone('apps/web/src/Hello.tsx', before, after)).toBe(true);
  });
});
