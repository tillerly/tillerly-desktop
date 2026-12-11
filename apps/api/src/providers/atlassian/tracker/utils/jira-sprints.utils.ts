import { Injectable } from '@nestjs/common';
import { JIRA_SPRINT_STATE, SPRINT_FIELD_TYPE } from '../jira.constants';
import { fieldsSchema, sprintsSchema } from '../jira.validators';
import type { TrackerSprint } from '../../../../connectors/trackers/trackers.types';

// The sprints of a Jira ticket: a custom field of Jira Software, with its own id on every site.
@Injectable()
export class JiraSprintsUtils {
  // The id of the sprint field, from the fields of the site; null without Jira Software.
  sprintFieldOf(fields: unknown): string | null {
    const parsed = fieldsSchema.safeParse(fields);
    return parsed.success
      ? (parsed.data.find((field) => field.schema?.custom === SPRINT_FIELD_TYPE)?.id ?? null)
      : null;
  }

  // A ticket in no sprint has no value; anything not a list of sprints counts as none. A state Jira
  // adds one day counts as closed.
  sprintsOf(value: unknown): TrackerSprint[] {
    const parsed = sprintsSchema.safeParse(value);
    return parsed.success
      ? parsed.data.map(({ id, name, state }) => ({
          id,
          name,
          state: JIRA_SPRINT_STATE[state.toLowerCase()] ?? 'closed',
        }))
      : [];
  }
}
