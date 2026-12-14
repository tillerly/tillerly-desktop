import { Injectable } from '@nestjs/common';
import type { RenderedPrompt, RenderInput } from '@tillerly/runner/protocol/runs/runs.interface';
import { PROMPT_PLACEHOLDER_PATTERN } from '../../custom-prompts/custom-prompts.constants';

const PLACEHOLDER = new RegExp(PROMPT_PLACEHOLDER_PATTERN, 'g');

// A prompt's `{{placeholders}}` filled, those left without a value reported missing: the run
// planner's rendering (the Runner fills its machine's paths with its own copy). `placeholdersOf`
// reads a template's names with the same regex, for a Custom prompt's check.
//
// The regex is built from `PROMPT_PLACEHOLDER_PATTERN`, the source the Studio marks placeholders
// with too, so that what is shown, checked and filled never disagree.
@Injectable()
export class PromptRendererUtils {
  // The variables of several sets as one, in their order: a name a later set gives is the later set's
  // (a session's guides, then its own variables, then the paths left for its Runner).
  variablesOf(sets: readonly RenderInput['variables'][]): RenderInput['variables'] {
    return Object.fromEntries(sets.flatMap((set) => Object.entries(set)));
  }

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
    return { text, missing: Array.from(missing) };
  }

  // The names of a template's placeholders, each once, in the order they first appear: read with the
  // regex the rendering fills them with, so that what a Custom prompt is checked against and what a
  // session fills never disagree.
  placeholdersOf(template: string): string[] {
    return Array.from(new Set(Array.from(template.matchAll(PLACEHOLDER), (match) => match[1])));
  }
}
