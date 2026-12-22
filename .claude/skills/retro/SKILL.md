---
name: retro
description: The retro of a change of this repository, once its code is written and reviewed (security-review, standards-review or code-review) — what worked, what did not, the root causes, and each lesson turned into an action (a fix, a task in the task list kept with the plans, a rule of a skill proposed, a gotcha, a memory). The Stop hook of .claude/settings.json (scripts/check-retro.mjs) asks for it when a session that ran a review would end without one. Use it then, and whenever the user asks for a retro or a retrospective of a piece of work.
---

# Retro

A review says what is wrong with **the code**; the retro says what was wrong with **the way it was
made**, so that the next change does not repeat it. It runs **once the code is written and reviewed**:
after `standards-review` (or `code-review`) and its fixes, before the work is reported done — the Stop
hook ([`scripts/check-retro.mjs`](../../../scripts/check-retro.mjs)) refuses to let a session end with
a review and no retro after it.

It is short, honest and specific. No praise for its own sake, no "communication could be better": every
point names what happened, with its evidence, and ends in an action or is dropped.

## 1. Gather the facts

From this session, not from memory of how it usually goes:

- **the plan against the result** — what was asked and decided (the grilling's IDs, the plan's step),
  what was built, and every deviation, with its reason;
- **what the reviews found** — security-review, standards-review, code-review, the videos: each
  finding kept, and **where it came from** (a case not tested, a rule not read, a shape copied, a fact
  not re-read after an `await`…);
- **what the gate and the tools cost** — a test that failed and why, a hook that looped, a command
  refused, a context that ran out, a round trip that a step done earlier would have saved;
- **what was recorded instead of fixed** — every gap and gotcha the change wrote: was each truly not
  small and mechanical?

## 2. Write the retro

In the user's language, in the reply, before the report of the work or as its last part:

```markdown
## Retro

**What worked**
- <what, and the evidence: a test that failed when the rule was inverted, a grilling that left no
  decision to take while building, …>

**What did not**
- <what happened> — <its root cause, one level below the symptom>

**Lessons for the next change**
- <the lesson> → <its action, and where it now lives>
```

- **Root causes, not symptoms.** "Four findings were exits of the wait" is a symptom; "the tests
  covered the answers, not the ways the wait can end" is the cause.
- **Three to six points per section** at most: the ones that change the next change.
- **What the user decided is not re-argued**: a retro questions how the work was done, not a
  decision recorded in `CONTEXT.md` or the plan.

## 3. Turn each lesson into an action

A lesson nobody acts on is forgotten by the next session. Each lands in exactly one place:

| The lesson is | Its action |
|---|---|
| a defect still in the change | fixed now, under the skill of its app — or asked, if it is a decision |
| work left for later | an item of the task list kept with the plans in `documents/plans/`, in the section it belongs to, with the date and its reason — the list is private, so a date is fine there |
| a rule of how code is written here | **proposed** as a change of `nestjs-backend`, `react-frontend` or `standards-review`, written as the rule and its reason with no attribution or date — the skills are the user's: asked, never edited alone |
| a fact of the code worth the next person knowing | a gotcha of the owning node under `documents/`, in the present, with no plan ID or date |
| how the user wants to work | a memory (`feedback`), if they confirm it |
| a cost of the tooling | an item of the task list kept with the plans in `documents/plans/`, or a line of the skill whose procedure caused it, with no attribution or date |

Say in the retro where each one went. A lesson with no action is cut.

What a lesson writes outside `documents/plans/` is public with the code (D187): it never names who
decided a rule or when, nor cites a plan's ID or a file of the plans. `npm run public-text` reports
what slips through.

## 4. Close

The retro ends the agent's work: then the report, and the question the work leaves (a commit, the
next step). Invoking this skill is what the Stop hook reads; a retro written without it is not seen,
and the session is asked again.

**The last step of every change is the person's review of the code, by hand.** The agent finishes
every step before it — the code, its tests and its nodes, `security-review`, `standards-review`,
`npm run verify`, `npm run e2e` and its videos, this retro — and commits nothing: a change read
whole by its author's tools is still read by no person, and a commit made before that review is one
the review has to undo. So the report hands the change over for review:

- **split into small commits, one concern each, in the order they are read**: a rule of a skill, a
  rule of the code, its words, the review's fixes. Each names its files, its size and what to read
  first, so that a person can review one commit in one sitting;
- **each commit's state fixed without committing it**: when its part is done and staged, the tree is
  written (`git write-tree`) and noted with its message in the session's scratchpad; the commits are
  made from those trees, in order, once the review is done. Parts that touch the same file stay
  separable that way, and no commit exists before the review. **Before the trees are written, HEAD is
  compared with the commit the change started from**: a commit made meanwhile from the shared working
  tree may hold lines of the change, or drop them; the trees are built on the new HEAD, and each file
  both touched is read in its diff. **Each message ends with the `Signed-off-by:` of its author**,
  their `user.name` and `user.email`: `git commit-tree` adds none of its own, as `git commit -s`
  would, and a pull request's DCO check refuses a commit without it (`CLAUDE.md`, §5);
- **what was not checked said beside it** — the browser in light and dark, the sidebar collapsed,
  the API refusing —, so that the review knows what no tool looked at.

What the review asks for is changed, under the skill of its app, and its gate runs again. A commit
is made only once the person has read it and said so; a push only on their word.
