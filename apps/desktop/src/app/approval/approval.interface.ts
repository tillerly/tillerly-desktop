import type { ApprovalOutcome } from './approval.types';

// The control plane's answer to an approval: its status and its body's text, read by
// ApprovalRulesUtils with the schema of the refusal it tells apart.
export interface ApprovalAnswer {
  status: number;
  text: string;
}

// One rule of what an approval's answer means: when it holds, the outcome.
export interface ApprovalOutcomeRule {
  holds: (answer: ApprovalAnswer) => boolean;
  outcome: ApprovalOutcome;
}

// The approval's body: the code this machine's Runner shows, and whether it replaces the person's
// Runner on another machine — sent once they said yes, and at once to this machine's API, which no other
// machine reaches (D205).
export interface ApprovalBody {
  code: string;
  replace?: true;
}

// What This machine says of the last approval: the machine the person kept their sessions on
// (their No to the 409), and the control plane's words for a refusal — none when it did not answer.
export interface ApprovalDetails {
  otherMachine: string | null;
  reason: string | null;
}
