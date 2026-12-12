import { describe, expect, test } from 'vitest';
import { ProjectMovesUtils } from '../../src/reassign/utils/project-moves.utils';
import { planOf, planTicket } from '../plans/plan-fixtures';
import { projectRecord } from '../projects/project-fixtures';
import { builderTicket, deliveryTicket, humanAction, openWork, workRun } from './reassign-fixtures';

// ProjectMovesUtils (D48, D59): the projects that move are the plan's repositories and every
// project its work is on; each goes to the new owner's project of its repository — its code host
// and its slug —, one they lack missing by its slug, one on no code host by its name, one of its
// slug on another code host missing too.

const moves = new ProjectMovesUtils();

const ofRepository = (name: string, owner: string, codeHost = 'bitbucket') =>
  projectRecord(name, {}, { id: `${owner}-${name}`, codeHost, codeHostRepo: `acme/${name}` });

describe('ProjectMovesUtils', () => {
  test("Given a plan's open work, when its projects are read, then they are the plan's repositories and every project its work is on, the old owner's others left out", () => {
    const projects = ['checkout', 'payments', 'billing', 'lending', 'docs', 'unrelated'].map(
      (name) => ofRepository(name, 'marco'),
    );
    const work = openWork({
      plan: planOf({
        projects: [projects[0]],
        tickets: [planTicket({ projectId: 'marco-payments' })],
        documentationProjectId: 'marco-docs',
      }),
      builderTickets: [builderTicket({ projectId: 'marco-billing' })],
      deliveryTickets: [deliveryTicket({ projectId: 'marco-lending' })],
      humanActions: [humanAction({ projectId: 'marco-checkout' })],
      runs: [workRun({ projectId: null })],
    });

    expect(moves.referencedOf({ work, projects }).map((project) => project.name)).toEqual([
      'checkout',
      'payments',
      'billing',
      'lending',
      'docs',
    ]);
  });

  test("Given the old owner's projects, when the new owner's are matched, then each goes to the new owner's project of its repository, and one they lack is missing by its slug, one on no code host by its name", () => {
    const referenced = [
      ofRepository('checkout', 'marco'),
      ofRepository('payments', 'marco'),
      projectRecord('scratch', {}, { id: 'marco-scratch' }),
    ];
    const targets = [ofRepository('checkout', 'lucia'), projectRecord('scratch', {}, { id: 'x' })];

    const moved = moves.movesOf(referenced, targets);

    expect([...moved.projectIds]).toEqual([['marco-checkout', 'lucia-checkout']]);
    expect(moved.missing).toEqual(['acme/payments', 'scratch']);
  });

  test('Given a repository of the old owner, when the new owner has one of its slug on another code host, then it is not theirs: it is missing', () => {
    const moved = moves.movesOf(
      [ofRepository('checkout', 'marco')],
      [ofRepository('checkout', 'lucia', 'another-host')],
    );

    expect([...moved.projectIds]).toEqual([]);
    expect(moved.missing).toEqual(['acme/checkout']);
  });
});
