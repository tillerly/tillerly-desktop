---
name: improve-codebase-architecture
description: Scan apps/api and apps/web for deepening opportunities, present them as a visual HTML report, then grill through whichever one the user picks.
disable-model-invocation: true
---

# Improve Codebase Architecture

Surface architectural friction and propose **deepening opportunities**:
refactors that turn shallow modules into deep ones. The aim is testability and
AI-navigability — and, in this repository, closing the distance between the
code and its standards.

## What this command reads

| What | Where |
|---|---|
| The domain glossary, contexts and decisions | `CONTEXT.md` — its **Decisions** table records choices this command must not re-litigate |
| What each area does, and where it departs from the standards | `documents/GRAPH.md`, then the owning node's **Against the standards** |
| How code must be written | `.claude/skills/nestjs-backend/` and `.claude/skills/react-frontend/` |

The `codebase-design` skill this command was written against does not exist in
this repository; its grilling is
[`grill-with-docs`](../grill-with-docs/SKILL.md) (the grilling loop, below). Their vocabulary is fixed here and must be
used exactly, without drifting into "component," "service," "API," or
"boundary":

- **module** — a unit with an interface and a hidden implementation
- **interface** — everything a caller must understand to use the module
- **depth** — the ratio between the two: a deep module hides much behind little
- **seam** — the line along which two modules can be pulled apart
- **adapter** — code whose only job is to translate across a seam
- **leverage** — how much future change one edit buys
- **locality** — related things being close enough to be wrong together, visibly

And its principles: the **deletion test**, "the interface is the test surface",
"one adapter = hypothetical seam, two = real".

## Process

### 1. Explore

**Scope before you scan: YAGNI.** Deepening a module pays off by making future
changes to it easier, so weight the parts of the codebase that change. Decide
*where* to look before you look:

- If the user named a direction (a module, a context, a page, a pain point),
  take it, and skip the inference below.
- Otherwise, walk back the commit history (`git log --oneline`) to find the
  hot spots, and let those paths pull your attention first. With little history,
  start from the nodes whose **Against the standards** list is longest.

Read `CONTEXT.md` and the owning nodes in `documents/` first.

Then spawn a sub-agent to walk the code. Don't follow rigid heuristics; explore
and note where you experience friction:

- Where does understanding one concept require bouncing between many small
  modules — or one 900-line file doing several jobs?
- Where are modules **shallow**, with an interface nearly as complex as the
  implementation (a service that forwards to Prisma, a wrapper that only guards
  `null`)?
- Where have pure functions been extracted for testability while the real bugs
  hide in how they are called (no **locality**)?
- Where do modules leak across their seams — a table written by two modules, a
  Prisma type in a view, an API shape restated in the web?
- Where does the code contradict the context map of `CONTEXT.md`?
- Which parts are untested, or hard to test through their current interface?

Apply the **deletion test** to anything you suspect is shallow: would deleting
it concentrate complexity, or just move it? "Concentrates" is the signal.

### 2. Present candidates as an HTML report

Write a self-contained HTML file to the OS temp directory so nothing lands in
the repo. Resolve the temp dir from `$TMPDIR`, falling back to `/tmp`, and
write `<tmpdir>/architecture-review-<timestamp>.html`. Open it (`open <path>`
on macOS) and tell the user the absolute path.

The report uses **Tailwind via CDN** for layout and **Mermaid via CDN** for
graph-shaped diagrams, mixed with hand-built CSS/SVG for editorial visuals.
Each candidate gets a **before/after visualisation**. Be visual.

For each candidate, render a card with:

- **Files**: which files and modules are involved, and the owning node
- **Problem**: why the current architecture causes friction
- **Solution**: plain English description of what would change
- **Benefits**: in terms of locality and leverage, and how tests would improve
- **Standards**: which rule of the skills it closes, if any
- **Before / After diagram**: side by side, illustrating the shallowness and the
  deepening
- **Recommendation strength**: `Strong`, `Worth exploring` or `Speculative`, as
  a badge

End with a **Top recommendation**: which candidate to tackle first and why.

**Use `CONTEXT.md` vocabulary for the domain, and the vocabulary above for the
architecture.** Talk about "the resolver's ticket claim module", not "the
TicketsServiceHelper", and not "the tickets service".

**Decision conflicts**: if a candidate contradicts a row of `CONTEXT.md`'s
Decisions, surface it only when the friction is real enough to reopen the
decision, and mark it in the card (_"contradicts the decision 'One ticket, one
repository', but worth reopening because…"_).

See [HTML-REPORT.md](HTML-REPORT.md) for the scaffold, diagram patterns and
styling.

Do NOT propose interfaces yet. After the file is written, ask the user: "Which
of these would you like to explore?"

### 3. Grilling loop

Once the user picks a candidate, grill it with
[`grill-with-docs`](../grill-with-docs/SKILL.md): its inventory, then the
decision tree one question at a time, waiting for each answer — constraints,
dependencies, the shape of the deepened module, what sits behind the seam, what
tests survive — and its alignment of the documents once the tree is closed. The
side effects below are this command's own, on top of it.

Side effects happen inline as decisions crystallise:

- **Naming a deepened module after a concept not in `CONTEXT.md`?** Add the term
  to its ubiquitous language, in the right context's table.
- **Sharpening a fuzzy term?** Update `CONTEXT.md` right there.
- **User rejects the candidate with a load-bearing reason?** Offer a row in
  `CONTEXT.md`'s Decisions table, framed as: _"Want me to record this so future
  architecture reviews don't re-suggest it?"_ Only when the reason would be
  needed by a future explorer; skip ephemeral ones ("not worth it right now").
- **Want to explore alternative interfaces?** Design it twice: spawn two
  sub-agents on the same problem with different constraints, then compare the
  two interfaces before picking one.
- **The candidate is agreed?** Update the owning node's **Against the
  standards** with what was agreed, so the next session finds it — in the
  present, with no plan ID, date or link into `documents/plans/`, as
  `grill-with-docs` says of every public document.
