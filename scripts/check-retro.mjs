#!/usr/bin/env node
// The retro of a change, asked for when a session ends (the Stop hook of .claude/settings.json):
// once the code is written and reviewed — `standards-review` or `code-review` invoked —, the session
// may not end before the `retro` skill is invoked after that review. Read from
// the session's transcript (the hook's `transcript_path`): the last review and the last retro invoked
// through the Skill tool, the main conversation only (a subagent's lines are `isSidechain`).
//
// Prints the hook's JSON — `decision: "block"` with the reason Claude reads — when a retro is owed,
// nothing otherwise. Anything it cannot read (no transcript, a line not JSON) owes nothing: a check
// of the process, never one that keeps a session from ending by its own failure.
import { readFileSync } from 'node:fs';

const REVIEWS = new Set(['standards-review', 'code-review']);
const RETRO = 'retro';

const readStdin = () => {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return {};
  }
};

// The skills the main conversation invoked, in order.
const skillsOf = (transcriptPath) => {
  let text = '';
  try {
    text = readFileSync(transcriptPath, 'utf8');
  } catch {
    return [];
  }
  return text.split('\n').flatMap((line) => {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      return [];
    }
    const content = entry?.message?.content;
    if (entry?.isSidechain || entry?.message?.role !== 'assistant' || !Array.isArray(content)) {
      return [];
    }
    return content
      .filter((part) => part?.type === 'tool_use' && part.name === 'Skill')
      .map((part) => String(part.input?.skill ?? ''));
  });
};

const input = readStdin();
const skills = skillsOf(input.transcript_path ?? '');
const lastReview = skills.findLastIndex((skill) => REVIEWS.has(skill));
const lastRetro = skills.lastIndexOf(RETRO);

if (lastReview >= 0 && lastRetro < lastReview) {
  process.stdout.write(
    JSON.stringify({
      decision: 'block',
      reason:
        'The code and its review are finished: run the retro of the change now — invoke the `retro` skill (.claude/skills/retro/SKILL.md) — before the session ends.',
    }),
  );
}
