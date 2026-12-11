# Building a screen

The design is built: the tokens, the fonts and the atoms, the helm mark, the shell, and every screen
of `04-SCREENS.md` as `06-DECISIONS.md` amends it. A new screen of this design, or a screen
changed, is built the same way. Show the plan of the work before writing code.

## Before the code: read and report

- Read this folder, then `CONTEXT.md`, then the screen's node under `documents/` and the code it
  names.
- Report which atoms, molecules and organisms already exist (`packages/ui/src`), which routes exist,
  and every place where the picture asks for data the API does not return.
- Write the screen's **brief** — from `04-SCREENS.md`, its PNG and `06-DECISIONS.md` — and have it
  approved before its code (the `react-frontend` skill: a brief approved before a screen is
  written). A question the brief cannot answer is asked, never decided.

## Molecules and organisms

The domain-free ones of `03-COMPONENTS.md` (`StatusGlyph`, `ListRow`, `SectionLabel`, `AskCard`,
`Segmented`, `FactRows`, `DetailPanes`…):

- Each is written with its first use: in its feature while one feature uses it, moved to
  `@tillerly/ui` at the second (the `react-frontend` skill: no dead abstraction, promote on the
  second use). No scratch route to show them.
- Each with a Vitest + Testing Library test: renders every variant, is reachable by keyboard, has its
  accessible name.

## The screen

- Map the API's contract to the molecules' props in one pure, tested function; a domain state to a
  glyph in a table of its feature.
- Add the i18n keys to the English bundle; no literal on screen.
- Cover loading, empty, error and the main state with MSW.
- Wire every hard-to-undo action to an `AlertDialog`; leaving with changes asks.
- Write or change its end-to-end test (`e2e/tests`, D131): the flow driven as a person would.
- Done when: it matches its `reference/png` at 1,440 px (spacing within 2 px, same hierarchy) as
  `06-DECISIONS.md` amends it, works at 1,100 and 390 px, in light and dark, with the sidebar
  collapsed and with the API refusing, passes keyboard-only use, and its tests pass.

## What not to do

- Do not copy the inline styles or the hex values of the references into components.
- Do not invent a colour for a state.
- Do not add a second primary action to a pane, or an action to a row that already has one.
- Do not draw what the API does not return: say so — it is a decision of its own
  (`06-DECISIONS.md`, What the pictures show that is not built).
- Do not change the routes that exist, or the terms of `CONTEXT.md`.
- Do not ship the acme sample data.
