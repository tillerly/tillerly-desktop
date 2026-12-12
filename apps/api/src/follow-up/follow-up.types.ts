// What the new comments on a ticket's pull request are: the member's replies only, or reviews.
export type ReviewOutcome = 'replies' | 'reviews';

// What the comments read on a ticket's tracker are: none new, or an answer to follow up.
export type AnswersOutcome = 'none' | 'answered';
