# Tokens

The values are in `tokens.css`, as shadcn variables for Tailwind v4. Merge that file into the app's global stylesheet; do not hard-code a hex in a component.

## Color

The palette is the product's (D148): black for what waits for the member and the primary action,
white panes on an off-white frame, greys with a green cast, green the supporting accent, red a
problem (`06-DECISIONS.md` › Colour). Dark is derived from the same palette (`.dark` in
`tokens.css`).

| Use | Token | Light |
|---|---|---|
| Pane | `background` | `#ffffff` |
| Frame, sidebar | `sidebar` | `#f6f7f5` |
| Ink, primary button, "yours" card | `foreground` / `primary` | `#0f1111` |
| Row hover | `secondary` / `muted` | `#ecefed` |
| A menu item hovered | `accent` / `sidebar-accent` | `#ecefed` |
| Selected row, active nav item | `selected` | `#eafbe9` |
| Secondary text | `text-2` | `#3e4440` |
| Labels, meta, placeholders | `text-3` / `muted-foreground` | `#666d67` |
| Region border, control border | `border` / `input` | `#d9deda` |
| Row hairline | `row-border` | `#ecefed` |
| Small label inside a black card | `on-primary-muted` | `#9aa19c` |
| Focus ring | `ring` | `#0f1111` |
| Done, a check, an ok badge | `success` | `#3bcb67` |
| A line, a Step running | `success-line` | `#69e36f` |
| Border and background of a green pill or choice | `success-soft` / `success-tint` | `#c9f7c8` / `#eafbe9` |
| A problem in words: a button, a badge, a field's error | `destructive` | `#be3535` |
| A problem in shapes: the failed glyph, the failed Step's hatch | `destructive-mark` | `#e95b5b` |
| Step not reached, Step waiting on somebody else | `step-pending` / `step-waiting` | `#d9deda` / `#666d67` |
| Added line of a diff | `diff-added` | `#ecefed` |
| A chart's series, in this order (D152) | `chart-1` … `chart-4` | `#2a78d6` / `#1baf7a` / `#6250d6` / `#e87ba4` |
| A period drawn for comparison on a chart | `chart-5` | `#666d67` |

Green is never text. A state is still told by its glyph and its words first (`01-PRINCIPLES.md` §3);
its colour only supports them. `.inverse` turns the palette over — black in the light theme, white
in the dark — for the ask card and the product's half of Sign in (`.inverse` and `.dark .inverse` in `tokens.css`).
The charts' series (D152) are blue, aqua, violet and magenta — no yellow nor orange, which read as a
warning, and no red, which is a problem —, stepped for the dark page in `.dark`; aqua and magenta are
under 3:1 on white, so every chart has its legend and its table.

## Type

- Sans: **Geist** 400 / 500 / 600. Mono: **Geist Mono** 400 / 500. Self-hosted, by `@fontsource-variable/geist` and `@fontsource-variable/geist-mono` (D142).
- Base 13 px. Scale: 11 (mono meta) · 12 (labels) · 13 (body) · 14 (emphasis, ask text) · 15 (page title) · 18 (Detail title) · 20 (big numbers).
- Titles: weight 600, letter-spacing −0.015em from 18 px up. Never uppercase.
- Mono for: ticket keys, branches, commits, paths, costs, counts, times, kbd, log lines.

## Space and shape

- Grid of 4 px. Pane padding 24 px; list gutters 14 px outside + 10 px inside the row (so a row's hover background is inset).
- Header height 52 px. Row height 36–44 px. Control height 32–36 px.
- Radius: 7 px controls and rows, 9–10 px cards, 99 px pills and glyphs.
- Borders are 1 px. No shadows on the page; overlays use the shadcn default.

## Fixed sizes

| Thing | Size |
|---|---|
| Sidebar | 264 px (min 240) |
| Detail pane | 380–480 px, default 420 |
| Main | min 440 px |
| Reading column (plan conversation) | max 680 px, centered in Main |
| Settings form column | max 760 px |
| Status glyph | 9 × 9 px |
| Step rail segment | 4 px tall (Detail header), 10 × 4 px (in a row) |
