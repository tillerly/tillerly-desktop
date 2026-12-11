import { Injectable } from '@nestjs/common';
import {
  CHECKOUT_PLACEHOLDERS,
  PLAN_REPOSITORY_PLACEHOLDER,
} from '@tillerly/runner/protocol/projects/projects.constants';
import type {
  CheckoutKind,
  CheckoutRequestOf,
  CheckoutTable,
} from '@tillerly/runner/protocol/projects/projects.types';

// The placeholders of a prompt that name a path of the Runner's machine. The run planner gives each one
// itself as its value, so that it survives the rendering and is not missing; the checkout answers the
// paths under the same names, and the Runner fills them in.
@Injectable()
export class CheckoutPlaceholdersUtils {
  private readonly names: CheckoutTable<string[]> = {
    repository: () => [...CHECKOUT_PLACEHOLDERS.repository],
    worktrees: () => [...CHECKOUT_PLACEHOLDERS.worktrees],
    plan: ({ repositories }) => [
      ...CHECKOUT_PLACEHOLDERS.plan,
      ...repositories.map((_, index) => this.repositoryPathName(index)),
    ],
  };

  // The names of the paths a working area of this request answers.
  namesOf<K extends CheckoutKind>(request: CheckoutRequestOf<K>): string[] {
    return this.names[request.kind](request);
  }

  // Each placeholder of the request standing for itself: what the run planner renders it with.
  leftForTheRunner<K extends CheckoutKind>(request: CheckoutRequestOf<K>): Record<string, string> {
    return Object.fromEntries(
      this.namesOf(request).map((name) => [name, this.placeholderOf(name)]),
    );
  }

  // The name of the path of a plan's repository, by its position in the request.
  repositoryPathName(index: number): string {
    return `${PLAN_REPOSITORY_PLACEHOLDER}${index + 1}`;
  }

  placeholderOf(name: string): string {
    return `{{${name}}}`;
  }
}
