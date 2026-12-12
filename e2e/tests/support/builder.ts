import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { onE2eDatabase } from '../../stack/database';
import type { SeededBuilderTicket, SeededStep } from './support.interface';
import type { BuilderStepName } from './support.types';

// The pages of the Builder the specs open and wait for.

// The Builder for the end-to-end specs: the pages they open and wait for, a ticket's row and detail
// on Start Workflow, and the Builder tickets the stack cannot bring by itself — seeded in the
// states a test gives, taken out, merged.
//
// The tickets of the projects, where a ticket is started.
export const START_WORKFLOW = '/builder/start';

// A Builder ticket's page, /builder/<id>: not Start Workflow's.
export const TICKET_PAGE = /\/builder\/(?!start\b)[^/?]+$/;

// The row of a ticket on Start Workflow, a link that chooses it: its name holds its key.
export const startRowOf = (page: Page, key: string): Locator =>
  page.getByRole('list', { name: 'Tickets of your projects' }).getByRole('link', { name: key });

// The detail pane of Start Workflow beside the list, from 1,100 px; a sheet under it.
export const startDetailOf = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'Ticket' });

// A ticket another spec started taken out of the Builder: Start Workflow lists it again.
export const removeBuilderTicket = (key: string): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM builder_tickets WHERE key = $1`, [key]);
  });

// The seven Steps, in the flow's order.
const FLOW: readonly BuilderStepName[] = [
  'plan',
  'publish',
  'resolve',
  'pull_request',
  'ci',
  'qa',
  'merge',
];

const PENDING: SeededStep = { state: 'pending', detail: {} };

// A Builder ticket of the member, on a project of theirs, with its Steps in the states the test
// gives — started five minutes ago, those not pending —: what the stack cannot bring a ticket to by
// itself, with no Runner. A key used again replaces the ticket of the run before. Its id, for its page.
export const seedBuilderTicket = (ticket: SeededBuilderTicket): Promise<string> =>
  onE2eDatabase(async (client) => {
    await client.query(`DELETE FROM builder_tickets WHERE key = $1`, [ticket.key]);
    const id = randomUUID();
    await client.query(
      `INSERT INTO builder_tickets (id, tenant_id, owner_id, key, summary, project_id, plan_id, status, created_at, updated_at)
       SELECT $1, tenant_id, member_id, $2, $3, id, $4, $5::"BuilderTicketStatus", now(), now()
       FROM projects WHERE id = $6`,
      [id, ticket.key, ticket.summary, ticket.planId, ticket.status, ticket.projectId],
    );
    for (const step of FLOW) {
      const seeded = ticket.steps[step] ?? PENDING;
      await client.query(
        `INSERT INTO builder_steps (id, builder_ticket_id, step, state, detail, attempt, started_at, updated_at)
         VALUES ($1, $2, $3::"BuilderStep", $4::"BuilderStepState", $5::jsonb,
           CASE WHEN $4 = 'pending' THEN 0 ELSE 1 END,
           CASE WHEN $4 = 'pending' THEN NULL ELSE now() - interval '5 minutes' END, now())`,
        [randomUUID(), id, step, seeded.state, JSON.stringify(seeded.detail)],
      );
    }
    return id;
  });

// A seeded Builder ticket merged now: its merge Step done at this moment, as the Builder writes it
// when the pull request is merged — what Outcomes counts (D149).
export const markMergedNow = (builderTicketId: string): Promise<void> =>
  onE2eDatabase(async (client) => {
    await client.query(
      `UPDATE builder_steps SET state = 'done', finished_at = now()
       WHERE builder_ticket_id = $1 AND step = 'merge'`,
      [builderTicketId],
    );
  });
