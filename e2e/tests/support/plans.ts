import { randomUUID } from 'node:crypto';
import { onE2eDatabase } from '../../stack/database';
import type { ConversationPromptRow, SeededPlanQuestion } from './support.interface';

// What the planner asks of a plan.

// The plans as the end-to-end tests read and seed them in the database: the page's path, the prompt
// a plan's planner conversation recorded, and an open question of its planner.
export const PLANS = '/plans';

// The prompt the plan's planner conversation started with — its owner's Custom prompt version, null
// for the Default instructions, and the revisions of the code's parts —, as the turn that started it
// recorded when it started: null when no turn started one.
export const conversationPromptOf = (planId: string): Promise<ConversationPromptRow | null> =>
  onE2eDatabase(async (client) => {
    const { rows } = await client.query<ConversationPromptRow>(
      `SELECT prompt_version_id AS "versionId", core_revision AS "coreRevision",
              default_instructions_revision AS "defaultInstructionsRevision"
       FROM plan_conversation_prompts WHERE plan_id = $1`,
      [planId],
    );
    return rows[0] ?? null;
  });

// An open question of the plan's planner, with the other answers it offers in their order: its id.
export const seedPlanQuestion = (question: SeededPlanQuestion): Promise<string> =>
  onE2eDatabase(async (client) => {
    const id = randomUUID();
    await client.query(
      `INSERT INTO plan_questions (id, plan_id, question, recommendation, why, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'open', now())`,
      [id, question.planId, question.question, question.recommendation, question.why],
    );
    for (const [position, text] of question.options.entries()) {
      await client.query(
        `INSERT INTO plan_question_options (question_id, position, text) VALUES ($1, $2, $3)`,
        [id, position, text],
      );
    }
    return id;
  });
