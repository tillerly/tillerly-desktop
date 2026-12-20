# Tillerly dashboard — "Workspace" redesign handoff

Read this folder before touching `apps/web`. It is the approved design of the dashboard and the rules to implement it.

## Read in this order

1. `README.md` (this file)
2. `01-PRINCIPLES.md` — the layout and the five rules every screen follows
3. `02-TOKENS.md` + `tokens.css` — colors, type, spacing, mapped to shadcn variables
4. `03-COMPONENTS.md` — which shadcn atoms to install, and the molecules and organisms to compose from them
5. `04-SCREENS.md` — every screen: route, regions, data, states, actions
6. `05-PLAN.md` — how a screen of this design is built, and when it is done
7. [`06-DECISIONS.md`](06-DECISIONS.md) — what was decided after the pictures were drawn: the rules of `CONTEXT.md` the design changed, the palette, the frame, screen by screen, what the pictures show that is not built, the open questions. **Where a picture, a brief or a principle and this file differ, it prevails.**
8. [`07-PROMPTS.md`](07-PROMPTS.md) — the Prompt Library and the Prompt Studio, drawn after the other screens: routes, panels, modes, every state, the confirmations and the keys; its references are `13-…` to `25-…`, written by `reference/source/WPrompts.mjs`

## What is in `reference/`

| Folder | What | Use it for |
|---|---|---|
| `reference/png/` | One screenshot per screen, 1440 px wide | The look. **The font in the PNGs is a fallback** (the capture had no network): the real type is Geist + Geist Mono |
| `reference/html/` | One static HTML page per screen (inline styles, no JS) | Exact sizes, colors, spacing, markup order. Open in a browser |
| `reference/source/` | The design sources (`*.dc.html`): a template plus a `renderVals()` with the sample data and the interaction logic | The **behaviour**: what is selectable, what each state looks like, the sample data |
| `brand/` | The helm mark's SVGs and its favicon set | The product's mark: the sidebar, Sign in, the favicons (D140) |

The references are frozen: a record of the screens as they were approved. A word renamed on screen
since — "Go to…" for "Search or jump", "Agents" for "Actors" — is the bundles' and `CONTEXT.md`'s,
never read off a reference, and the references are not drawn again for it.

The HTML and the sources use inline styles and hex colors because they are design files. **Do not copy them into the app.** Rebuild each screen with shadcn components, Tailwind classes and the tokens of `tokens.css`.

## Hard rules (from `CONTEXT.md`, unchanged)

- Only **shadcn/ui** components (Radix base, Nova style, Tailwind CSS v4, Lucide icons). Atoms live in `packages/ui/src/atoms` (`@tillerly/ui`, D178), are written by the shadcn CLI and are **never edited there**.
- Domain-free compositions go in `packages/ui/src` (molecules, organisms, the page templates). Each feature in `apps/web/src/features` (and in `apps/admin/src/features`, the control panel) composes those.
- Every word on screen comes from the **i18next** bundle. English is the source; the words in this handoff are the terms of `CONTEXT.md`. Add keys, never literals.
- An action hard to undo asks first, in an **AlertDialog**: publish a plan, delete a plan or a draft, remove a credential or a connector, revoke a Runner, delete a worktree, deactivate a member, cancel a ticket, stop or cancel a session. Leaving a form with changes asks too.
- Lists that grow load by pages, newest first, with **Load more**. Open human actions are always listed in full.
- Tests: Vitest + Testing Library + MSW, in jsdom. A rule moved out of a component is tested without a DOM.
- A screen shows what the API returns. **If a picture needs data the API does not return, stop and say so**: keeping it is a decision of its own (`06-DECISIONS.md`, What the pictures show that is not built).

## Sample data

Everything in the references is the example organization **acme**. Never ship it; it only shows shape and density.
