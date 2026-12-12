import { describe, expect, test } from 'vitest';
import type {
  TrackerSprintState,
  TrackerSprint,
} from '../../src/connectors/trackers/trackers.types';
import { JiraSprintsUtils } from '../../src/providers/atlassian/tracker/utils/jira-sprints.utils';
import { TrackerSprintsUtils } from '../../src/connectors/trackers/utils/tracker-sprints.utils';

// JiraSprintsUtils and TrackerSprintsUtils: the sprint field by its custom type, none without Jira
// Software; sprints keep id, name and state, a state Jira does not have today counted closed, none
// for a ticket in no sprint; the current sprint the active one, else the next future one, else the
// last closed one, else none.

const sprints = new JiraSprintsUtils();
const current = new TrackerSprintsUtils();

const sprint = (id: number, state: TrackerSprintState): TrackerSprint => ({
  id,
  name: `Sprint ${id}`,
  state,
});

describe('sprintFieldOf', () => {
  test('Given the fields of a site with Jira Software, when read, then the sprint field is the custom field of its type', () => {
    // given
    const fields = [
      { id: 'summary', schema: { type: 'string' } },
      {
        id: 'customfield_10016',
        schema: {
          type: 'number',
          custom: 'com.atlassian.jira.plugin.system.customfieldtypes:float',
        },
      },
      {
        id: 'customfield_10020',
        schema: { type: 'array', custom: 'com.pyxis.greenhopper.jira:gh-sprint' },
      },
    ];

    // then
    expect(sprints.sprintFieldOf(fields)).toBe('customfield_10020');
  });

  test('Given a site without Jira Software, when read, then there is no sprint field', () => {
    expect(sprints.sprintFieldOf([{ id: 'summary', schema: null }])).toBeNull();
    expect(sprints.sprintFieldOf({ errorMessages: [] })).toBeNull();
  });
});

describe('sprintsOf', () => {
  test('Given the sprint field of a ticket, when read, then it keeps the id, the name and the state', () => {
    // given
    const value = [
      {
        id: 41,
        name: 'Sprint 41',
        state: 'CLOSED',
        boardId: 7,
        goal: '',
        startDate: '2026-09-01T08:00:00.000Z',
      },
    ];

    // then
    expect(sprints.sprintsOf(value)).toEqual([{ id: 41, name: 'Sprint 41', state: 'closed' }]);
  });

  test('Given a sprint state Jira does not have today, when read, then it counts as closed', () => {
    expect(sprints.sprintsOf([{ id: 50, name: 'Sprint 50', state: 'ARCHIVED' }])).toEqual([
      { id: 50, name: 'Sprint 50', state: 'closed' },
    ]);
  });

  test('Given a ticket in no sprint, when read, then it has no sprints', () => {
    expect(sprints.sprintsOf(null)).toEqual([]);
    expect(sprints.sprintsOf(undefined)).toEqual([]);
    expect(sprints.sprintsOf(['com.atlassian.greenhopper.service.sprint.Sprint@1[id=1]'])).toEqual(
      [],
    );
  });
});

describe('currentSprintOf', () => {
  test('Given a ticket carried over to the active sprint, when read, then it is in the active sprint', () => {
    expect(current.currentSprintOf([sprint(41, 'closed'), sprint(42, 'active')])).toEqual(
      sprint(42, 'active'),
    );
  });

  test('Given a ticket planned in two future sprints, when read, then it is in the next one', () => {
    expect(
      current.currentSprintOf([sprint(44, 'future'), sprint(43, 'future'), sprint(40, 'closed')]),
    ).toEqual(sprint(43, 'future'));
  });

  test('Given a ticket whose sprints are all closed, when read, then it is the last one it was in', () => {
    expect(current.currentSprintOf([sprint(41, 'closed'), sprint(39, 'closed')])).toEqual(
      sprint(41, 'closed'),
    );
  });

  test('Given a ticket in no sprint, when read, then it has none', () => {
    expect(current.currentSprintOf([])).toBeNull();
  });
});
