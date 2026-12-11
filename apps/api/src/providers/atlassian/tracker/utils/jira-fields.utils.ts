import { Injectable } from '@nestjs/common';
import { STORY_POINTS_FIELD_NAMES } from '../jira.constants';
import { fieldsSchema } from '../jira.validators';

// The fields of a site that hold what the service reads by their meaning, whatever their id there.
@Injectable()
export class JiraFieldsUtils {
  // The id of the story points field, from the fields of the site; null when it has none.
  storyPointsFieldOf(fields: unknown): string | null {
    const parsed = fieldsSchema.safeParse(fields);
    const named = (name: string) =>
      parsed.success
        ? parsed.data.find((field) => field.name?.trim().toLowerCase() === name)?.id
        : undefined;
    return STORY_POINTS_FIELD_NAMES.map(named).find((id) => id !== undefined) ?? null;
  }
}
