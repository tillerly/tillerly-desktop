import { Injectable } from '@nestjs/common';
import type { RenderedPrompt, RenderInput } from '../../protocol/runs/runs.interface';

const PLACEHOLDER = /\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g;

// The prompt renderer: a prompt's {{name}} placeholders filled, an unknown or empty value reported
// as missing; the Runner's own copy of the API's (D96).
@Injectable()
export class PromptRendererUtils {
  // Fills the {{name}} placeholders of a prompt. An unknown or empty value is reported as missing,
  // so a run never starts with a half-filled prompt.
  render({ template, variables }: RenderInput): RenderedPrompt {
    const missing = new Set<string>();
    const text = template.replace(PLACEHOLDER, (placeholder, name: string) => {
      const value = variables[name];
      if (value === undefined || value === '') {
        missing.add(name);
        return placeholder;
      }
      return String(value);
    });
    return { text, missing: [...missing] };
  }
}
