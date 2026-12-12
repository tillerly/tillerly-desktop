import { describe, expect, test } from 'vitest';
import { AdfUtils } from '../../src/providers/atlassian/tracker/utils/adf.utils';

// AdfUtils.toMarkdown: a description with a heading, marks, a list and code the same in markdown; a
// nested list indented; no description empty; an unknown node's text kept.

const adf = new AdfUtils();

const text = (value: string, marks: { type: string; attrs?: { href?: string } }[] = []) => ({
  type: 'text',
  text: value,
  marks,
});

describe('AdfUtils.toMarkdown', () => {
  test('Given a description with a heading, marks, a list and code, when it is converted, then it is the same in markdown', () => {
    // given
    const document = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [text('Steps')] },
        {
          type: 'paragraph',
          content: [
            text('Open '),
            text('checkout', [{ type: 'code' }]),
            text(' and '),
            text('pay', [{ type: 'strong' }]),
          ],
        },
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [text('first')] }] },
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [text('docs', [{ type: 'link', attrs: { href: 'https://x.y' } }])],
                },
              ],
            },
          ],
        },
        { type: 'codeBlock', attrs: { language: 'ts' }, content: [text('const a = 1;')] },
      ],
    };

    // when
    const markdown = adf.toMarkdown(document);

    // then
    expect(markdown).toBe(
      '## Steps\n\nOpen `checkout` and **pay**\n\n- first\n- [docs](https://x.y)\n\n```ts\nconst a = 1;\n```',
    );
  });

  test('Given a nested list, when it is converted, then the inner items are indented', () => {
    const document = {
      type: 'doc',
      content: [
        {
          type: 'orderedList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [text('outer')] },
                {
                  type: 'bulletList',
                  content: [
                    {
                      type: 'listItem',
                      content: [{ type: 'paragraph', content: [text('inner')] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(adf.toMarkdown(document)).toBe('1. outer\n  - inner');
  });

  test('Given no description, when it is converted, then it is empty', () => {
    expect(adf.toMarkdown(null)).toBe('');
  });

  test('Given a node it does not know, when it is converted, then its text is kept', () => {
    expect(
      adf.toMarkdown({
        type: 'doc',
        content: [{ type: 'panel', content: [{ type: 'paragraph', content: [text('note')] }] }],
      }),
    ).toBe('note');
  });
});
