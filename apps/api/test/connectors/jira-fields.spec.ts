import { describe, expect, test } from 'vitest';
import { JiraFieldsUtils } from '../../src/providers/atlassian/tracker/utils/jira-fields.utils';

// JiraFieldsUtils.storyPointsFieldOf: the Story Points field whatever its case, the story point
// estimate of a team-managed project, Story Points winning over it, none for no such field or
// fields that do not parse.

const fields = new JiraFieldsUtils();

describe('JiraFieldsUtils.storyPointsFieldOf: the field a site keeps the story points in', () => {
  test('Given a site with a Story Points field, when its fields are read, then it is that one, whatever its case', () => {
    expect(
      fields.storyPointsFieldOf([
        { id: 'summary', name: 'Summary' },
        { id: 'customfield_10112', name: 'Story points' },
      ]),
    ).toBe('customfield_10112');
  });

  test('Given a team-managed project, when its fields are read, then the story point estimate is the field', () => {
    expect(
      fields.storyPointsFieldOf([{ id: 'customfield_10016', name: 'Story point estimate' }]),
    ).toBe('customfield_10016');
  });

  test('Given a site with both, when its fields are read, then Story Points wins', () => {
    expect(
      fields.storyPointsFieldOf([
        { id: 'customfield_10016', name: 'Story point estimate' },
        { id: 'customfield_10112', name: 'Story Points' },
      ]),
    ).toBe('customfield_10112');
  });

  test('Given no such field, or fields that do not parse, when they are read, then there is none', () => {
    expect(fields.storyPointsFieldOf([{ id: 'summary', name: 'Summary' }])).toBeNull();
    expect(fields.storyPointsFieldOf('not a list')).toBeNull();
  });
});
