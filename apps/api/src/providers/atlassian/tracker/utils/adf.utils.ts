import { Injectable } from '@nestjs/common';
import type { AdfNode, AdfRender } from '../jira.types';

// The inline marks of a text, as markdown, innermost first.
const MARKS: Readonly<Record<string, (text: string, href: string | undefined) => string>> = {
  code: (text) => `\`${text}\``,
  strong: (text) => `**${text}**`,
  em: (text) => `*${text}*`,
  strike: (text) => `~~${text}~~`,
  link: (text, href) => (href ? `[${text}](${href})` : text),
};

// A Jira description (Atlassian Document Format) as markdown, for the ticket's detail.
@Injectable()
export class AdfUtils {
  // A Jira description (Atlassian Document Format) as markdown: paragraphs, headings, lists, code,
  // quotes, rules, tables and inline marks. A node it does not know gives its text.
  toMarkdown(document: AdfNode | null): string {
    return document ? this.render(document, 0).trim() : '';
  }

  private readonly blocks: Readonly<Record<string, AdfRender>> = {
    doc: (node, depth) => this.children(node, depth, '\n\n'),
    paragraph: (node, depth) => this.inline(node, depth),
    heading: (node, depth) => `${'#'.repeat(node.attrs?.level ?? 1)} ${this.inline(node, depth)}`,
    bulletList: (node, depth) => this.list(node, depth, () => '- '),
    orderedList: (node, depth) => this.list(node, depth, (index) => `${index + 1}. `),
    listItem: (node, depth) => this.children(node, depth, '\n'),
    codeBlock: (node, depth) =>
      `\`\`\`${node.attrs?.language ?? ''}\n${this.children(node, depth, '')}\n\`\`\``,
    blockquote: (node, depth) =>
      this.children(node, depth, '\n\n')
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n'),
    rule: () => '---',
    table: (node, depth) => this.children(node, depth, '\n'),
    tableRow: (node, depth) => `| ${this.children(node, depth, ' | ')} |`,
    tableHeader: (node, depth) => this.children(node, depth, ' '),
    tableCell: (node, depth) => this.children(node, depth, ' '),
    hardBreak: () => '\n',
    mention: (node) => node.attrs?.text ?? '',
    text: (node) => this.marked(node),
  };

  private render(node: AdfNode, depth: number): string {
    return (this.blocks[node.type] ?? ((other) => this.children(other, depth, '')))(node, depth);
  }

  private children(node: AdfNode, depth: number, separator: string): string {
    return (node.content ?? []).map((child) => this.render(child, depth)).join(separator);
  }

  private inline(node: AdfNode, depth: number): string {
    return this.children(node, depth, '');
  }

  // Each item on its line; a nested list is indented under its item.
  private list(node: AdfNode, depth: number, bullet: (index: number) => string): string {
    const indent = '  '.repeat(depth);
    return (node.content ?? [])
      .map((item, index) => `${indent}${bullet(index)}${this.render(item, depth + 1).trimStart()}`)
      .join('\n');
  }

  private marked(node: AdfNode): string {
    return (node.marks ?? []).reduce(
      (text, mark) => MARKS[mark.type]?.(text, mark.attrs?.href) ?? text,
      node.text ?? '',
    );
  }
}
