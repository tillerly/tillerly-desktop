import { Injectable } from '@nestjs/common';

// What the agents put on the tickets they create, so that the tickets land in the project whose filter
// reads them: the label of the project's Tickets filter.
@Injectable()
export class NewTicketFieldsUtils {
  labelsOf(labels: string[]): string[] {
    return [...new Set(labels.map((label) => label.trim()).filter(Boolean))];
  }

  fieldsFor(labels: string[]): string {
    const unique = this.labelsOf(labels);
    return unique.length === 0
      ? 'with no label'
      : `with ${unique.length === 1 ? 'the label' : 'the labels'} ${this.list(unique)}`;
  }

  // The title of a triaged bug: its repository, then the error.
  triageTitleFormatFor(repoName: string): string {
    return [
      '${repository_name} | Error title',
      `- \${repository_name}: ${repoName}`,
      '- Error title: a short, human-readable title that includes the error signature',
    ].join('\n');
  }

  // The summary of a planned ticket, as the planner describes it.
  plannedSummaryFormat(): string {
    return '<repository> | <impacted service> | T<N> - <title>';
  }

  private list(values: string[]): string {
    const quoted = values.map((value) => `\`${value}\``);
    return quoted.length <= 1
      ? (quoted[0] ?? '')
      : `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}`;
  }
}
