import { Injectable } from '@nestjs/common';
import type { RenderInput } from '../../protocol/runs/runs.interface';

const PLACEHOLDER = /\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g;

// The last filling of a prompt: the {{name}} placeholders the API left for this machine — its paths
// — filled; any other left as written.
@Injectable()
export class PromptRendererUtils {
  // A name this machine has no value for is no fault: the API refuses a session whose prompt lacks
  // one of its own before it sends the job, and what it sends holds the words of a member and of a
  // ticket, which may write {{name}} themselves.
  render({ template, variables }: RenderInput): string {
    const values = new Map(Object.entries(variables).filter(([, value]) => value !== ''));
    return template.replace(PLACEHOLDER, (placeholder, name: string) =>
      String(values.get(name) ?? placeholder),
    );
  }
}
