import { Injectable } from '@nestjs/common';
import type { OpenEpicsJqlInput, ProjectTicketsJqlInput } from '../jira.interface';

// The JQL the Jira adapter writes: values quoted, and the tickets of the projects read on one site.
@Injectable()
export class JiraJqlUtils {
  quote(value: string): string {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }

  // The tickets of the projects of one site: each project's own are those of its tracker's project,
  // with its label when it has one; the newest first.
  projectTicketsJql({ sources, includeDone }: ProjectTicketsJqlInput): string {
    const projects = sources
      .map(
        (source) =>
          `(${this.clauses([`project = ${this.quote(source.projectKey)}`, this.labelClause(source.label ?? '')])})`,
      )
      .join(' OR ');
    return `${this.clauses([`(${projects})`, 'issuetype != Epic', !includeDone && 'statusCategory != Done'])} ORDER BY updated DESC`;
  }

  // The open epics of the projects, the most recently updated first; with words, those whose title
  // holds them, the last one as a prefix.
  openEpicsJql({ projectKeys, text }: OpenEpicsJqlInput): string {
    const projects = projectKeys.map((key) => this.quote(key)).join(', ');
    const words = this.searchWordsOf(text);
    return `${this.clauses([
      `project in (${projects})`,
      'issuetype = Epic',
      'statusCategory != Done',
      words && `summary ~ ${this.quote(`${words}*`)}`,
    ])} ORDER BY updated DESC`;
  }

  // The words of a search, without the characters Jira's text search reserves: a title is found by
  // its words, never by an operator someone typed.
  private searchWordsOf(text: string): string {
    return text
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .join(' ');
  }

  private clauses(parts: (string | null | false)[]): string {
    return parts.filter((part): part is string => Boolean(part)).join(' AND ');
  }

  private labelClause(label: string): string | null {
    return label.trim() ? `labels = ${this.quote(label.trim())}` : null;
  }
}
