import { Injectable } from '@nestjs/common';
import { isAbsolute } from 'node:path';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { ReposRootNotAbsolute } from '../settings.errors';
import type { WorkspaceUpdate } from '../settings.types';

// What a member may set as their workspace. The first row that does not hold is the refusal.
const FOLDER_RULES: readonly Rule<WorkspaceUpdate, DomainError>[] = [
  {
    // Left out, or cleared (empty or null: none), or a whole path.
    holds: ({ reposRoot }) => !reposRoot || isAbsolute(reposRoot),
    refusal: ({ reposRoot }) => new ReposRootNotAbsolute(reposRoot ?? ''),
  },
];

@Injectable()
export class WorkspaceRulesUtils {
  folderRefusal(update: WorkspaceUpdate): DomainError | null {
    return FOLDER_RULES.find((rule) => !rule.holds(update))?.refusal(update) ?? null;
  }
}
