# Prompts — the Prompt Library and the Prompt Studio

The brief of the screens of the member's Custom prompts — the Prompt Library and the Prompt
Studio — and of the control panel's Prompt blocks, approved before their code (react-frontend: a
brief approved before a screen is written). It replaced the first prompts page (one tab per actor, a
textarea, the Builder's note: [prompts-and-permissions](../../documents/prompts-and-permissions.md#the-prompts-page)).

It is drawn on the API's contracts — the Core instructions and the Default instructions, the
Effective prompt and the revisions; `/api/prompts`: Custom prompts, the Prompt draft, Prompt
versions, the Active version; a session's Prompt fact; `/api/prompt-blocks` — and on the editor's
spike (CodeMirror 6, the preview, Blocks as ranges of text, its nine limits).
[What the contracts lack](#what-the-contracts-lack) lists what the screens needed that the contracts
did not answer, and how each stands.

The references are `reference/html/13-…` to `24-…`, written by `reference/source/WPrompts.mjs`
([References](#references)). Every word on them is a proposal for the English bundle
(`lib/i18n/en/prompts.ts`), in the terms of `CONTEXT.md`.

## Words

| Term | On screen | Note |
| --- | --- | --- |
| **Actor** | "agent": the sidebar's **Agents**, "Every agent", "Choose at least one agent." | The code's word; on screen an agent, as on Policies |
| **Core instructions** | "Core instructions" · "Tillerly's, always sent, never edited" | Read-only everywhere, with a lock |
| **Default instructions** | "Default instructions" | What a Custom prompt replaces |
| **Default prompt** | "Default prompt" | The two parts together: what runs with no Active version |
| **Custom prompt** | "Custom prompt"; a row shows its **name** | Several per actor, each named |
| **Prompt draft** | "Draft" | One per Custom prompt, autosaved, **never run** |
| **Prompt version** | "Version 3", short "v3" | Immutable, numbered per prompt |
| **Active version** | "Active" (the green check) · "Runs now" | At most one per member and actor |
| **Effective prompt** | "Effective prompt" | Core instructions, `## Instructions`, the version (or the Default instructions), the Policy note |
| **Prompt block** | "Block"; "Built-in" and "Yours" | Copied on insert, never linked |
| **Policy** note | "Your Policy note" | What the member's Policy adds after the prompt (`PolicyPromptUtils.noteOf`, D153) |

No new term. "Original default" is said in words: "the Default instructions it started from".

## Routes

| Route | Screen |
| --- | --- |
| `/prompts` | `replace` to `/prompts/triage` (the first actor, as today's first tab) |
| `/prompts/:actor` | **Prompt Library** of the actor (`triage`, `resolver`, `planner`, `publisher`); an unknown actor is Page not found. `?prompt=<id>` chooses the Custom prompt shown in the detail pane; none chosen shows the Default prompt |
| `/prompts/:actor/:promptId` | **Prompt Studio** on that Custom prompt. `?version=<n>` opens version *n* read-only; `?compare=<a>..<b>` opens a comparison (`draft`, `active`, a number, `origin`, `default`); `?mode=blocks\|markdown\|preview\|split` the mode (Markdown when absent) |

The mode, the version and the comparison are in the URL so a session's Prompt fact opens the
version it ran, and Back returns to the mode before. The panels' sizes are not: they are a
preference of the view (D143, `useDefaultLayout`).

## 1. The Prompt Library — `/prompts/:actor`

Ref: [`13-prompts-library`](reference/html/13-prompts-library.html) (the Default prompt chosen),
[`14-prompts-library-prompt`](reference/html/14-prompts-library-prompt.html) (a Custom prompt
chosen, the migrated notice), [`15-prompts-library-empty`](reference/html/15-prompts-library-empty.html)
(no Custom prompt, New prompt open), [`23-prompts-library-dark`](reference/html/23-prompts-library-dark.html).

- **Question**: *which prompt do my agents run, and which can I make them run?*
- **Primary action**: **Activate** a version — in the detail pane of a Custom prompt. **New prompt**
  is the header's one action; **Back to the default** is quiet text under "Runs now".
- **What is scanned**: the actor's Custom prompts, a row each: name; `v3 · draft changed 2 h ago`
  (or `No version yet` / `Draft only`); the **Active** mark. The order is creation, newest first
  (stable under a refresh), the active one not moved.

| Pane | Content |
| --- | --- |
| Sidebar list | **Agents**: Triage, Resolver, Planner, Publisher (the API's order), a row each — the name, and under it what runs: "Default prompt" or "<name> · v3". The actor shown is selected (`selected`) |
| Main | `Page` header: the actor's name · "N Custom prompts" · **New prompt** (outline, a menu: **Blank**, **From the default**, **From a version…**). Then **Runs now**: one line — the green check and "<name>, version 3", activated when, with **Open** and the quiet **Back to the default**; or "Default prompt" with the dashed glyph. Then **Your Custom prompts** (`ListRow`s on `Item`, a `⋯` menu each). Then **Default prompt** as the last row, "Tillerly's · Core instructions and Default instructions", which chooses it |
| Detail | **The Default prompt** chosen: "Default prompt of the Resolver", **Core instructions** (lock, "Tillerly's, always sent, never edited", folded to its first 6 lines with **Show all N lines**, monospace, read-only), **Default instructions** (the text, read-only, scrolling), its revision in mono (`3f9a2c1`); footer: **Create from the default** (primary). **A Custom prompt** chosen: its name, made from what ("From the Default instructions of 12 Nov", "Blank", "From Careful resolver v2"), the notice if migrated, **Versions** (the last five: number, description, date; the active one checked; **All versions in the Studio →**), facts (Draft changed, Versions, Created); footer: **Open in the Studio** (outline) and **Activate…** (primary: a menu of its versions, newest first, disabled with "Save a version first" when it has none) — or, on the active one, **Activate…** lists the others and the line "Version 3 runs now" |

Row menu (`⋯`, `DropdownMenu`): **Open in the Studio**, **Duplicate** (from its latest version; a
prompt with no version has no Duplicate: [What the contracts lack](#what-the-contracts-lack)),
**Rename** (an inline `Input` in the row, `↵` saves, `Esc` cancels), **Activate…**, **Archive**
(quiet, last; on the active prompt disabled with its reason "Go back to the default or activate
another prompt first" and, if the API still refuses, `PromptIsActive`'s sentence by `ErrorNotice`).

**New prompt**: a `Dialog` — **Name** (prefilled "Resolver prompt", "Resolver prompt 2"…), **Start
from** (`Segmented`: Blank / The default / A version), with *A version* a `Select` of the actor's
prompts and their versions; **Create** opens the Studio on it. From the header's menu the dialog
opens on the choice made.

**The migrated notice**, on a prompt with `fromFirstVersion` — on its row (the needs-you glyph and
"Review before activating") and at the top of its detail and of its Studio: *"This prompt is your
first version's. It repeats the protocol that is now in the Core instructions: review it before
activating, or it is said twice."* — `Notice`, level needs-you, with **Open in the Studio**.

The Builder's note is gone: the protocol it guarded is in the Core instructions, which no Custom
prompt can drop. Nothing replaces it.

```
┌ Sidebar ─────────┬ Resolver · 3 Custom prompts ─────────── [New prompt ▾] ┬ Default prompt of the Resolver ─┐
│ Agents           │ Runs now                                               │ 🔒 Core instructions            │
│  Triage          │  ✓ Careful resolver, version 3 · 2 days ago            │   Tillerly's, always sent       │
│   Default prompt │    Open · Back to the default                          │   # Resolver …   (6 lines)      │
│ ▌Resolver        │ Your Custom prompts                                    │   Show all 214 lines            │
│   Careful · v3   │  Careful resolver        v3 · draft 2 h ago  ✓ Active ⋯│ Default instructions            │
│  Planner         │  Fast fixes              Draft only               ⋯    │   You resolve the tickets of    │
│   Default prompt │  ● Resolver prompt (first version)                     │   {{repoName}} …                │
│  Publisher       │      v1 · Review before activating            ⋯        │   revision 3f9a2c1              │
│   Default prompt │ ────────────────────────────────────────────────────── │                                 │
│                  │  Default prompt · Tillerly's                     ›     │ [Create from the default]       │
└──────────────────┴────────────────────────────────────────────────────────┴─────────────────────────────────┘
```

- **First screen** (1280×800, sidebar open): Runs now, every Custom prompt (a member has a handful),
  and the Default prompt's first lines.
- **Live**: none. Read when the page opens and after each write (`promptsKeys`); never polled — only
  its member changes their prompts.
- **Patterns**: list + detail (`DetailPanes`, `PanesAsync`), `ListRow`, `SectionLabel`, `Notice`,
  `FactRows`, `ConfirmDialog`, `DropdownMenu`, `Dialog`, `Segmented`, `Collapsible` (the Core
  instructions folded), `ScrollArea`. **No new atom.**

### The Library's states

| State | What shows |
| --- | --- |
| Loading | The sidebar's four actors as `Skeleton` rows; the main pane's three rows; the detail's text as skeleton lines |
| Empty (no Custom prompt) | Runs now says "Default prompt"; **Your Custom prompts** is `EmptyState`: *"No Custom prompt of the Planner yet. Its sessions run the Default prompt. Write your own instructions, starting from the default or from a blank page."* — **Create from the default** (primary) and **Start blank** (outline) ([`15`](reference/html/15-prompts-library-empty.html)) |
| Error | *"Your prompts could not be read. The Default prompt still runs. Try again."* — `ErrorNotice` with **Try again**, in the main pane; the sidebar's actors stay (they are the code's) |
| Failed, data on screen | `StaleNotice`: *"Not refreshed: this may not be current."* |
| Active / inactive | The active row: the green check and **Active** (`LabelledBadge`, ok); the others nothing. Runs now repeats it in words |
| Archive refused | `PromptIsActive`: *"This prompt holds the version that runs. Go back to the default or activate another prompt first."* |

### The Library's confirmations (AlertDialog)

| Action | Title | Text | Confirm |
| --- | --- | --- | --- |
| Activate | Activate version 3 of Careful resolver? | Your Resolver sessions run it from the next one, in every project of yours, instead of the Default prompt. A session already running keeps its prompt. | **Activate version 3** |
| Back to the default | Go back to the Default prompt? | Your Resolver sessions run the Default instructions from the next one. Careful resolver and its versions stay in your library. | **Go back to the default** |
| Archive | Archive Fast fixes? | It leaves your library. Its versions stay readable from the sessions that ran them. You cannot undo this. | **Archive** (destructive) |

## 2. The Prompt Studio — `/prompts/:actor/:promptId`

Ref: [`16-prompt-studio-markdown`](reference/html/16-prompt-studio-markdown.html),
[`17-prompt-studio-blocks`](reference/html/17-prompt-studio-blocks.html),
[`18-prompt-studio-preview`](reference/html/18-prompt-studio-preview.html) (the Effective prompt),
[`19-prompt-studio-split`](reference/html/19-prompt-studio-split.html) (the conflict),
[`20-prompt-studio-version`](reference/html/20-prompt-studio-version.html) (a version read-only),
[`21-prompt-studio-compare`](reference/html/21-prompt-studio-compare.html),
[`22-prompt-studio-activate`](reference/html/22-prompt-studio-activate.html),
[`24-prompt-studio-new-block`](reference/html/24-prompt-studio-new-block.html) — and in dark,
distraction-free, [`25-prompt-studio-dark`](reference/html/25-prompt-studio-dark.html).

- **Question**: none — it **hosts one act**: write the instructions of an actor, then keep them as a
  version.
- **Primary action**: **Save version** (header, right). **Activate** is the second, outline, beside
  it, for the newest version when it is not the active one; any other version is activated from the
  history.
- **What is scanned**: the text. In Blocks mode the outline of its sections; on the right the
  versions, newest first.

> **The Studio is document-first (D170, [CONTEXT.md](../../CONTEXT.md)).** The three panels below
> are replaced by the document and **one** panel on its right, opened on demand — the Block Library
> by **Add blocks** (toolbar), the Version History by **History** (header) —, one at a time, none
> when the Studio first opens. **Edit**, a live preview in CodeMirror (the Markdown text still the
> only source, D168), is the default view in a reading column of 680–800 px, beside Markdown,
> Preview, Split and **Outline** — the Blocks mode below, by that name; `/` at the start of a line
> opens a menu of formats and blocks. The header keeps one primary action by state. Where this note
> and the text below differ, this note prevails; the references `16`–`25` show the layout of before
> ([prompts-and-permissions](../../documents/prompts-and-permissions.md#the-prompt-studio)).

The Studio lives in the app's main area, the app's sidebar as on every page (its list: the four
actors, the Studio's actor selected). The main area is **one header and three panels**, a
`ResizablePanelGroup` of its own with a persisted layout (`useDefaultLayout`, id
`prompt-studio`), each side panel collapsible to nothing by its button or by dragging it shut:

| Panel | Default | Min | Content |
| --- | --- | --- | --- |
| **Block Library** (left) | 260 px | 220 px | Search; **All / Built-in / Yours** (`Segmented`); groups **For every agent**, **For the Resolver** (built-in), **Yours** (custom); a row each: drag handle (`GripVertical`), name, one line of description, **Insert** (`Plus`, "Insert Testing" for assistive technology) on hover and focus, a `⋯` menu (built-in: **Duplicate as yours**; yours: **Edit**, **Duplicate**, **Delete**); the block chosen opens its text under it (read-only, 8 lines, **Show all**). Foot: **New block** (outline, full width) |
| **Editor** (centre) | the rest | 440 px | Its toolbar, the text in the mode chosen, its status line |
| **Version History** (right) | 280 px | 240 px | **Draft** first; the versions, newest first; then **Default instructions it started from** and **Current Default instructions**; foot: **Compare…** |

Under 1,100 px both side panels start collapsed and open as `Sheet`s over the editor (the frame's
rule, the same breakpoint); under 760 px the Studio shows the editor alone, its panels from the toolbar.

**The header** (52 px): the trail *Prompts / Resolver / Careful resolver* (`Trail`, the last part
the prompt's name, **Rename** in the `⋯` menu); after it the **Active** mark when a version of this
prompt runs ("Active · v3") or "Not active"; then the **draft state** (below); right: **Activate
v4** (outline, when the newest version is not active), **Save version** (primary), `⋯` (**Rename**,
**Duplicate**, **Archive**, **Open in the Library**).

**The toolbar** (40 px, under the header, the editor's width): left, the panel button of the Block
Library (`PanelLeft`); the mode, a `Segmented` **Blocks · Markdown · Preview · Split**; right,
**Placeholders** (`Braces`: a menu of the actor's placeholders with their meaning, choosing one
inserts it at the cursor), **Undo** and **Redo**, **Search** (`⌘F`, CodeMirror's panel), **Expand**
(`Maximize2`: distraction-free, both panels collapsed, again to restore them), and the panel button
of the history (`PanelRight`).

**The status line** (28 px, under the text, mono 11 px, `text-3`): "12,480 of 100,000 characters ·
Ln 42, Col 7 · 2 unknown placeholders". Over the limit: the count in `destructive` and "Too long by
N characters" — the draft still saves (it never runs), **Save version** is disabled.

### The modes — one text, four views

The Markdown text is the only source: no mode writes it on open or on switch (the spike: CodeMirror 6
gave every fixture back byte for byte). Switching mode keeps the cursor and the scroll on the same
section.

- **Markdown** ([`16`](reference/html/16-prompt-studio-markdown.html)): CodeMirror 6 — line numbers,
  Markdown highlighting in the tokens (headings weight 600, code mono on `muted`, a bare tag `<error>`
  in `text-2`), wrapping on, the active line on `secondary`, search and replace, undo and redo, the
  placeholders marked (`{{repoName}}` on `success-tint` with a `success-soft` border, its meaning in
  a `Tooltip`; an **unknown** one with a dashed `destructive-mark` underline and *"Not filled for the
  Resolver"*), autocomplete after `{{` (the actor's placeholders, each with its meaning).
- **Blocks** ([`17`](reference/html/17-prompt-studio-blocks.html)): the **outline** of the text — a
  section is a heading up to the next heading of its level or higher, carrying its sub-sections (limit
  1, below). A row per section: drag handle, fold chevron, the heading as written (`##` in `text-3`,
  indented by level), its line count in mono; on hover and focus **Move up**, **Move down** and `⋯`
  (**Edit in Markdown**, **Duplicate section**, **Delete section** — confirmed). Between two rows a
  thin **Insert here** line on hover and focus (a block of the library, or an empty section
  `## New section`). A row unfolded shows its text, editable in place (the same CodeMirror, ranged to
  the section). The text before the first heading is a **fixed first row**, "Before the first
  heading", never moved (limit 3). Dragging a section shows CodeMirror's drop line; the keyboard does
  the same with `⌥↑`/`⌥↓` (Pragmatic drag and drop for the outline). A move is one undo step.
- **Preview** ([`18`](reference/html/18-prompt-studio-preview.html)): `react-markdown` + `remark-gfm`,
  no HTML interpreted — a bare tag `<error>` reads as text, `<script>` too —, an image shown as its
  link (limit 8), in the reading column of 680 px. A `Segmented` above it: **This prompt** /
  **Effective prompt** (below).
- **Split** ([`19`](reference/html/19-prompt-studio-split.html)): Markdown left and Preview right,
  50/50, a resizable handle between; the preview follows the editor's scroll by section. Under an
  editor panel of 900 px Split is offered disabled with "Too narrow: widen the editor or collapse a
  panel".

### The Effective prompt

**Preview › Effective prompt**: what a session of this actor would be told, built in the browser
from parts the API answers, **never filled**:

1. **Core instructions** — a section heading with a lock and "Tillerly's, always sent, never
   edited", the text on `muted`, read-only, folded to 12 lines (**Show all**).
2. **`## Instructions`** — the fixed heading the API adds, in mono, then the **draft** of this prompt (or
   the version opened read-only), the one layer that is editable: **Edit** returns to Markdown at the
   same place.
3. **Your Policy note for the Resolver** — the text the member's Policy adds after the prompt, on
   `muted`; none: *"Your Policy adds nothing to the Resolver's prompt."* with **Open Policies →**.
   Read from the library's `policyNote` ([What the contracts lack](#what-the-contracts-lack)).

Every placeholder is marked as in the editor; a column on the right (240 px, hidden under 1,100 px,
then a `Popover` from **Placeholders**) lists those the text names with their meaning —
"`{{repoName}}` the repository's name, in every session", "`{{baseBranch}}` the base branch of the
session's project" — and an unknown one with the square glyph. Their meanings are words of the
bundle ([What the contracts lack](#what-the-contracts-lack)).

### The draft and its states

The draft autosaves **2 seconds after the last change** (`PUT …/draft` with `expectedUpdatedAt`).
The header says its state, a glyph and a word, `aria-live="polite"` only on Conflict and Not saved:

| State | Glyph | Words |
| --- | --- | --- |
| Saved | done (green check) | "Draft saved" · its time in a tooltip |
| Unsaved | waiting (hollow ring) | "Unsaved changes" — between a keystroke and the save |
| Autosaving | running (arc) | "Saving…" |
| Not saved | failed (red square) | "Draft not saved" · **Try again**; it retries by itself at the next change. Leaving asks |
| Conflict (409 `DraftChanged`) | failed | "Changed elsewhere" and a `ProblemBanner` over the editor: *"This draft was changed in another tab or window. Your last changes are not saved."* — **Copy my text** (outline) and **Load the saved draft** (primary). Never overwritten ([`19`](reference/html/19-prompt-studio-split.html)). Editing is paused until one is chosen |
| Differs from the newest version | — | A line in the history's Draft row: "Changed since v3" — or "Same as v3" |

**Save version** opens a `Dialog`: *"Save the draft as version 4"*, **Description, optional**
(`Input`, "What changed, for you in a month"), the count of characters, **Save version 4**. The
API's `UnknownPlaceholders` is said in it — *"These placeholders are not filled for the Resolver:
{{repoNmae}}. Fix them to save a version."* — the dialog kept; the draft is untouched. Saved: a
toast "Version 4 saved" with **Activate** (the toast's action, confirmed).

### Version History — the right panel

Ref: [`20`](reference/html/20-prompt-studio-version.html), [`21`](reference/html/21-prompt-studio-compare.html).

| Row | First line | Second line | Mark |
| --- | --- | --- | --- |
| Draft | **Draft** | "Changed 2 min ago · changed since v3" | the draft state's glyph |
| Version | **Version 3** | its description, else "No description"; its date in mono | **Active** (green check) on the active one |
| Origin | **Default instructions it started from** | `3f9a2c1 · 12 Nov` (mono) | lock. Absent on a prompt made blank or from another prompt |
| Current default | **Current Default instructions** | "Changed since this prompt started" / "Unchanged" | lock |

Choosing a row opens it in the editor; `↑`/`↓` move, `↵` opens. A version's `⋯`: **Compare with
the draft**, **Compare with the active version**, **Compare with…**, **Restore as version 5**,
**Activate** (not on the active one). The origin's and the default's `⋯`: **Compare with the
draft**, **Create a prompt from it**. The foot's **Compare…**: a `Popover` with two `Select`s
(*Compare* and *with*: Draft, Active, each version, the two defaults) and **Compare**.

**A version opened** is **read-only** ([`20`](reference/html/20-prompt-studio-version.html)): a
band over the text — the lock, *"Version 2 · saved 3 Nov · read-only"*, **Back to the draft**
(primary), **Restore as version 5** and **Activate** (outline); the mode stays (Blocks shows its
outline without handles or menus); the toolbar's edit tools are disabled; the header's draft state
is kept (the draft still exists). The defaults open the same way, their band naming them.

**Compare** ([`21`](reference/html/21-prompt-studio-compare.html)): `@codemirror/merge` in the
editor panel, read-only both sides — a bar *"Compare Version 2 with Draft"* (each side a menu),
**Side by side / Unified** (`Segmented`; Unified alone under an editor of 900 px), **Next change**
and **Previous change** (`F7`/`⇧F7`), "6 changes", **Close** (`Esc`). Added lines on `diff-added`
with `+` and weight 500, removed ones `text-3`, struck through, with `−` (§3 of
`01-PRINCIPLES.md`); unchanged runs of more than 6 lines folded ("24 unchanged lines"). Two equal
texts: *"Version 2 and the draft are the same."*

**Restore** asks: *"Restore version 2 as version 5?"* — *"Its text becomes version 5 and your
draft. Versions 3 and 4 stay as they are. Your draft's text now is replaced: save it as a version
first if you want to keep it."* — **Restore as version 5**.

### The Block Library — the left panel

Ref: [`24`](reference/html/24-prompt-studio-new-block.html).

- **Insert** puts the block's text **as plain Markdown, with no marker**: at the cursor in Markdown
  and Split; after the section chosen in Blocks (or on an **Insert here** line). A block that does
  not start with a heading gets a blank line around it. The draft then autosaves as any edit.
- **Drag** a row by its handle onto the editor (CodeMirror's drop line) or onto the outline (between
  two rows); the keyboard way is **Insert** (the spike: "always provide alternatives to dragging").
- **New block** / **Edit** / **Duplicate as yours**: a `Dialog` — **Name** (1–80), **Description,
  optional**, **For** (a `Checkbox` per actor, the prompt's checked; at least one), **Text** (the
  same CodeMirror, 12 lines, placeholders marked for the actors chosen), **Create block** /
  **Save block**. Refusals said in it: `UnknownPlaceholders`, and `BlockRestatesTheCore` —
  *"A block cannot name a workflow tool (claim_ticket): those calls are the Core instructions'."*
- **Delete** a block of yours asks: *"Delete the block Testing?"* — *"Prompts that inserted it keep
  their text."*
- Built-in blocks have no Edit nor Delete, and no `⋯` item for them is rendered.
- Empty search: *"No block matches "flaky". Clear the search, or create it with New block."* Error:
  *"The blocks could not be read. Your text is not affected."* with **Try again**; the editor stays
  usable.

### What the editor cannot do, told on screen

| Limit | Where it shows | Words |
| --- | --- | --- |
| 1. A section carries its sub-sections | Blocks, the moved row's tooltip while dragging | "Moves with its 3 sub-sections" |
| 2. The last section has no final line break | Blocks, when it is moved | Toast: "A line break was added at the end of Testing so it stays a section." |
| 3. Text before the first heading is no block | Blocks, its fixed row | "Before the first heading · stays first" |
| 4. Nothing smaller than a section moves | Blocks, under the outline, once | "Paragraphs and list items move in Markdown." |
| 5. A heading inside a list or a quote | Blocks | Not a row: the outline counts the document's headings only |
| 6. CRLF | Markdown, the status line, when the text has them | "Windows line breaks are kept" |
| 7. A saved version is trimmed | Save version's dialog, when the draft starts or ends with spaces or blank lines | "Spaces and blank lines at the start and the end are not kept in a version." |
| 8. Images | Preview, in place of the image | "Image: <alt> (<url>) — not loaded in the preview" |
| 9. A file dropped inserts its text | — | Accepted as text |

"Unsupported syntax" has one notice of its own, above the preview, when the text holds HTML:
*"HTML is shown as text: the preview runs none, and the agent reads it as written."* — `Notice`,
information, dismissible for the session.

### The Studio's states

| State | What shows |
| --- | --- |
| Loading | The header's trail and the toolbar; the editor's gutter and 12 skeleton lines; the history's 4 skeleton rows; the blocks' 6 |
| Error (the prompt) | *"This prompt could not be read. Your draft is safe on the server. Try again, or go back to your prompts."* — **Try again**, **Back to the Library** |
| Not found / not yours | Page not found, as every page (the API answers 404 for another member's) |
| Error (a panel) | Said in the panel only, the editor usable (above) |
| Archived (opened from a run) | The whole Studio read-only: a band *"Archived prompt · read-only. The sessions that ran it still show it."* — **Duplicate as a new prompt** (primary); no Save version, no Activate, no autosave; the history readable and comparable |
| Read-only version | Above ([`20`](reference/html/20-prompt-studio-version.html)) |
| Migrated prompt | The migrated notice above the text, until a version 2 is saved |
| Too long, unknown placeholder, conflict, not saved | Above |
| Live | Nothing polls: the draft is the member's, and another tab's change shows as the conflict at the next save. The library's key is read again after Activate |

### The Studio's confirmations (AlertDialog)

Activate (from the header, the history or the toast) — *"Activate version 4 of Careful resolver?"*
*"Your Resolver sessions run it from the next one, in every project of yours, instead of version
3."* — **Activate version 4** ([`22`](reference/html/22-prompt-studio-activate.html)). Back to the
default, Archive: as the Library's. Restore: above. **Leaving with changes not saved** (a change in
the 2 seconds before its save, a draft not saved, a conflict): `LeaveChangesDialog` — *"Leave
without saving?"* *"Your last changes are not in the draft yet."* — **Keep editing** / **Discard**.
A draft saved asks nothing: it is kept.

### Keyboard and focus

| Keys | Does |
| --- | --- |
| `⌥1` `⌥2` `⌥3` `⌥4` `⌥5` | Edit, Markdown, Preview, Split, Outline (not `⌘1…`: the browser's tabs) |
| `⌘S` | Save the draft now (the autosave's timer skipped) |
| `⇧⌘S` | **Save version…** |
| `⌘F` · `⌥⌘F` | Search · Search and replace (CodeMirror) |
| `⌘Z` · `⇧⌘Z` | Undo · Redo — a block inserted and a section moved are one step each |
| `⌘\` | Expand: distraction-free, again to restore the panels |
| `↑` `↓` · `⌥↑` `⌥↓` · `←` `→` · `↵` | Blocks: move between sections · move the section · fold, unfold · edit it |
| `F7` · `⇧F7` | Compare: next, previous change |
| `Esc` | Closes a comparison, a version opened (back to the draft), the search |

`Tab` inside the editor indents; `Esc` then `Tab` leaves it (CodeMirror's `indentWithTab` and its
escape). The focus order follows the panels left to right: the header (trail, Activate, Save
version, `⋯`), the Block Library (search, filter, the rows, New block), the toolbar, the text, the
status line, the history (its rows, Compare…). Each panel is a landmark — `aside` "Block library",
`section` "Editor", `aside` "Versions" —; a panel collapsed leaves the order. After a section is
moved, the focus stays on its row (restored by hand). Every icon button has its name and a
`Tooltip` with its keys (`KbdHint`).

## 3. Prompt blocks — `/admin/prompt-blocks`, the control panel

The built-in blocks are the platform's (D169): a **super admin** creates, changes, reorders
and deletes them here, with no release, and every member's Block Library reads them at its next read.
No reference page: the screen is the control panel's table (`OrganizationsPage`'s) and the Block
Library's dialog ([above](#the-block-library--the-left-panel)).

- **Question**: *which built-in blocks does every member's Prompt Studio offer, and in what order?*
- **Primary action**: **New block** (the header's). Then, per row, **Move up** / **Move down**
  and a `⋯` menu: **Edit**, **Delete** (quiet, last).
- **What is scanned**: the blocks in their position: name, id, actors, description.

**The control panel's header** gains its entries (`app-shell`): after the product's mark,
**Organizations** then **Prompt blocks**, links of the header, the one shown marked
(`aria-current="page"`). Organizations is marked on the panel's home (`/admin`) and an organization's page.

| Region | Content |
| --- | --- |
| Header | `Page`: "Prompt blocks" · **New block** (primary). Description: *"The built-in blocks of every member's Prompt Studio, in this order. A change reaches their Block Library at its next read; prompts that already contain a block keep their copy."* |
| Table | Columns **Block** (the name, weight 500), **Id** (Geist Mono, `text-muted-foreground`), **For** ("Every agent" when the four, else their names: "Triage, Planner"), **Description** (wrapping), and the actions: **Move up** (`ArrowUp`), **Move down** (`ArrowDown`) — icon buttons named "Move Testing up" —, disabled at the edges; `⋯` (**Edit**, **Delete**) |

**New block** / **Edit**: a `Dialog` (`sm:max-w-2xl`) — **Id** (New block only, mono, *"Lowercase
words joined by hyphens, as `testing` or `role-and-objective`. It never changes."*), **Name**
(1–80), **Description** (1–500; a built-in block has one), **For** (a `Checkbox` per actor, at least
one), **Text** (the Studio's CodeMirror in Markdown, 12 lines, its placeholders marked and offered
after `{{` for the actors checked — any of them —, an unknown one with the dashed underline and *"Not
filled for the Triage or Planner"*), **Create block** / **Save block**. Checked first by the
contract's schemas, each field's sentence beside it; then the API's refusals said in the dialog as
their sentences: `UNKNOWN_PLACEHOLDERS`, `BLOCK_RESTATES_THE_CORE`, `BUILTIN_BLOCK_ID_TAKEN`,
`BUILTIN_BLOCK_NAME_TAKEN`. Saved: a toast *"Testing created."* / *"Testing saved."*, the dialog
closed.

```
┌ Tillerly · Control panel   Organizations  ▌Prompt blocks                       ☾  Ada ▾ ┐
├ Prompt blocks ───────────────────────────────────────────────────────────── [New block] ┤
│ The built-in blocks of every member's Prompt Studio, in this order. …                    │
│ Block           Id                  For               Description                        │
│ Role and goal   role-and-objective  Every agent       Who the agent is and what it …  ↑↓⋯ │
│ Testing         testing             Resolver          Run the tests the change …      ↑↓⋯ │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

| State | What shows |
| --- | --- |
| Loading | `Async`'s skeleton |
| Empty | `EmptyState`: *"No built-in blocks yet. Members' Prompt Studios offer none until you create the first."* |
| Error | `Async`'s error with **Try again** (the API's sentence) |
| A move or a delete refused | Its sentence beside the row's actions (`ErrorNotice`: the row owns its writes); after a move, the list read again |
| Live | None: read when the page opens and after each write — only a super admin changes them |

**Delete** asks (`AlertDialog`): *"Delete the block Testing?"* — *"Members' prompts that already
contain this block keep their copy."* — **Delete block** (destructive).

**Keyboard**: every action is a button (`Tab`), the moves too; the menu by `↵`/`Space`, then
`↑`/`↓`. The dialog's text: `Tab` indents inside it, `Esc` then `Tab` leaves it.

## Components

From `03-COMPONENTS.md` and `apps/web/src/ui`, as they exist:

- **Atoms** (all present): `resizable`, `scroll-area`, `button`, `toggle-group`, `dropdown-menu`,
  `dialog`, `alert-dialog`, `popover`, `tooltip`, `input`, `input-group`, `checkbox`, `field`,
  `label`, `collapsible`, `item`, `skeleton`, `kbd`, `sonner`, `native-select` (the compare and
  version pickers: `select` is not installed — a `DropdownMenu` of radio items where a native
  select does not fit).
- **Molecules and organisms** (present): `StatusGlyph`, `GlyphLines`, `Segmented`, `Notice`,
  `ErrorNotice`, `StaleNotice`, `EmptyState`, `Loading`, `LabelledBadge`, `FactRows`, `Trail`,
  `ConfirmButton`, `ConfirmDialog`, `LeaveChangesDialog`, `BusyButton`, `FormField`, `RowActionsCell`,
  `DetailPanes`, `PanesAsync`, `Async`, `Section`.
- **New, domain-free** (`ui/organisms`, each with its own test): `CodeEditor` (CodeMirror 6 mounted
  on a ref; the tokens' theme light and dark; read-only; extensions passed in — placeholders,
  completion — by the feature), `MarkdownPreview` (`react-markdown` + `remark-gfm`, no HTML, images
  as links), `SectionOutline` (the outline of a Markdown text, its moves and folds as ranges, the
  keyboard of Blocks), `TextCompare` (`@codemirror/merge`, side by side and unified). **New
  molecule**: `SaveState` (a glyph and a word for saved / unsaved / saving / not saved / conflict,
  labels as props). `ProblemBanner` of `03-COMPONENTS.md` is the existing `Notice` at level problem.
- **The feature** (`features/prompts/`): the library's rows, the actor list, the Effective prompt's
  three layers, the version history, the block library, the dialogs; the state → glyph tables (the
  draft's state, a row's Active) as pure, tested functions.

The packages are the spike's recommendation, each installed as a decision (CLAUDE.md §5): CodeMirror
6 for the editor, `react-markdown` and `remark-gfm` for the preview, `@codemirror/merge` for a
comparison; none for dragging — the Block Library's drags, and the outline's, are the platform's
drag events (documents/prompts-and-permissions.md, The Block Library).

## What the contracts lack

What the screens needed that the first contracts did not answer, and how each stands.

| The screen needs | The contract had | How it stands |
| --- | --- | --- |
| A version's **id**, to activate it (`PUT /active/:actor { versionId }`) and to start a prompt from it (`from: { kind: 'version', versionId }`) | `number`, `description`, `createdAt`, no id | Added: a version's summary carries its `id`, the active version its `versionId` |
| The **Policy note** of the actor, the third layer of the Effective prompt | Nothing: `PolicyPromptUtils.noteOf` ran only while a session was prepared | Added: `policyNote` per actor on the library — the note of the member's Policy for that actor, `''` when none |
| Each placeholder's **meaning** | `placeholders` are names | The dashboard's bundle, `prompts.placeholders.<name>` (a word on screen is i18next's anyway); `repositoryPath<n>` by its pattern; a name with no entry shows alone |
| **Duplicate** a prompt with no version | `from` takes a version or the default | Duplicate is offered only with a version (the latest); a draft-only prompt has no Duplicate |
| `latestVersion` on the library's row: its number **and** date | Its shape was not written | Its number, or `null` before the first; the row says the number and when the draft changed |
| The Studio's **Current Default instructions** row's "Changed since this prompt started" | `originRevision` and the default's `instructionsRevision` | Compared in the dashboard: equal revisions, "Unchanged" |
| The Library's **"activated when"** after Runs now, a prompt's **Created** fact, and its made-from line for a prompt made blank or from another prompt's version ("Blank", "From Careful resolver v2") | The active version has no instant; a prompt no creation date; `originRevision` is null for both a blank start and a version's | Left out: Runs now without its time, no Created fact, the made-from line only for a prompt made from the Default instructions (its revision's `firstSeenAt`). Adding them to the contract is a decision of its own |

## References

| File | Shows |
| --- | --- |
| `13-prompts-library` | The Library of the Resolver: Runs now, three Custom prompts (one active, one draft-only, one migrated), the Default prompt chosen — Core instructions folded, Default instructions |
| `14-prompts-library-prompt` | The migrated prompt chosen: its notice, its version, Activate… |
| `15-prompts-library-empty` | The Planner with no Custom prompt: the empty state, the New prompt dialog |
| `16-prompt-studio-markdown` | The Studio in Markdown: both panels, the placeholders marked, one unknown, the draft saved |
| `17-prompt-studio-blocks` | Blocks: the outline, a section unfolded, a section focused with its moves, Insert here, the fixed first row |
| `18-prompt-studio-preview` | Preview › Effective prompt: the three layers, the placeholders' meanings |
| `19-prompt-studio-split` | Split, the draft in conflict |
| `20-prompt-studio-version` | Version 2 opened read-only from the history |
| `21-prompt-studio-compare` | Version 2 compared with the draft, side by side |
| `22-prompt-studio-activate` | The Activate confirmation over the Studio |
| `23-prompts-library-dark` | The Library in dark |
| `24-prompt-studio-new-block` | The New block dialog over the Studio, the Block Library searched |
| `25-prompt-studio-dark` | The Studio in dark, distraction-free (both panels collapsed), Markdown |

They follow this folder's conventions with one difference: they are **written by a script**,
`reference/source/WPrompts.mjs`, instead of the design tool's `*.dc.html` (whose runtime is not in
the repository), so that the thirteen pages share one sidebar, one header and one set of tokens.
`node design/dashboard/reference/source/WPrompts.mjs` writes `reference/html/`; with `--png` it also
renders `reference/png/` at 1,440 × 900 with the repository's Playwright (Chromium). Their colours
are the variables of `tokens.css` (D148), light and `.dark`, not the hex of the first twelve pages,
which predate the palette; type Geist and Geist Mono; icons Lucide's paths; inline styles only.
