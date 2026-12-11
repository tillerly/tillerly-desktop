import { describe, expect, test } from 'vitest';
import { membersHomeOf, OUTSIDE_HOME } from './way-home';

describe('membersHomeOf', () => {
  test('Given a member of a team, when a page is not found, then the way back is Work', () => {
    expect(membersHomeOf('team')).toEqual({ to: '/work', label: 'notFound.toWork' });
  });

  test('Given a member of no team, when a page is not found, then the way back is the teams, their home (D51)', () => {
    expect(membersHomeOf('organization')).toEqual({
      to: '/settings/teams',
      label: 'notFound.toTeams',
    });
  });
});

describe('OUTSIDE_HOME', () => {
  test('Given a page outside the frame, when it is not found, then the way back is the dashboard’s root, which sends each to their home', () => {
    expect(OUTSIDE_HOME).toEqual({ to: '/', label: 'notFound.toDashboard' });
  });
});
