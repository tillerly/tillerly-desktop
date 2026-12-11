# Testing

Vitest + Testing Library + MSW, in jsdom. A test exists to catch a regression
the member would notice; if it cannot fail for a reason they care about,
delete it.

What `apps/web`'s tests cover, and where they fall short, is in
`documents/testing.md`. Everything below is what a test written here must look
like.

## Layout

- Beside the code: `features/builder/ticket-filters.test.ts`,
  `features/builder/BuilderPage.test.tsx`.
- MSW handlers in `src/mocks/handlers.ts`, **typed by the API's contracts**, so
  a fixture that drifts from a view fails the type-check before it fails a
  test.
- One setup file for the server, the clock and the time zone.

## What to test

1. **Pure rules in isolation** — the filters of the Builder page, which
   human actions start a ticket, what a draft becomes as a body, the plural
   helper, the formatters. Cheap, and they catch the most. They exist because law 1 moved
   them out of the components.
2. **A feature's behaviour through the DOM.** Render the page, let MSW answer,
   assert on what is on screen: "the slot shows *Needs you* and two human
   actions".
3. **The states.** For every page with data: success, empty, error, pending —
   and **failed while data is on screen**, which a polling dashboard hits
   every time the API restarts. The error test is the one that finds real bugs.
4. **Refusals by `code`.** For every write: what the page shows when the API
   refuses it, with the API's body (`{ code, message }`) served by MSW.
5. **Accessibility invariants** where they carry meaning: the form has labelled
   fields, the error is announced, the destructive action asks first and the
   dialog names what will be lost.
6. **A refresh, on a page that polls.** `vi.useFakeTimers({ shouldAdvanceTime:
   true })`, a changed response through `server.use`, then
   `vi.advanceTimersByTimeAsync(LIVE_MS)` — the cadence imported, never
   restated — and assert both halves of "Live data" (`ui-ux.md`): the state on
   screen changed, and what the member was doing (focus, an open menu, typed
   text) did not. `WorkPage.test.tsx` does it for a refresh that fails.

## What never to test

- Snapshots of markup — they fail on every honest change and pass through every
  real bug.
- Implementation details: state variables, hook call counts, class names.
- The library. TanStack Query works; you are testing your usage of it.
- The exhaustiveness of a label table — the compiler already proves it.

## How

```tsx
// Query by what the member perceives, in this order:
screen.getByRole('button', { name: 'Run now' })    // best
screen.getByLabelText('Timeout (minutes)')
screen.getByText('Nothing waiting for you.')
screen.getByTestId('…')                            // last resort, justify it
```

- **Tests render with the real i18n instance in English**, the first language,
  so a query reads the words a member reads. A test that finds an element by
  its translation key, or mocks `t` to return the key, cannot catch a missing or
  wrong sentence — which is half of what a screen test is for.
- One unit test asserts that every other language has exactly the English
  keys, plural forms included; the types catch a missing key, the test catches
  an extra one left behind.
- `userEvent`, never `fireEvent`.
- `findBy*` for anything asynchronous; never a `waitFor` around a bare
  `getBy*` when `findBy*` says it better, and never a `sleep`.
- **Polling under test**: fake timers, advanced by the cadence constant the
  hook uses — never by a number written in the test.
- Override MSW per test with `server.use(...)` for the error, empty and
  refusal cases.
- Assert on the request when it is the point of the test
  (`expect(await request.json()).toEqual({ … })`), not on internal calls.

## Use the app's own factories

A test harness may **configure** a production module. It may not build its own
version of one.

```tsx
// Wrong: a different client, missing every default the real one carries.
new QueryClient({ defaultOptions: { queries: { retry: false } } })

// Right: the app's client, with one default overridden.
const client = createQueryClient()
client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, retry: false } })
```

**Ask of any harness helper: if I inverted the rule this test is named after,
would it fail?** If not, the helper has replaced the thing under test.

## Test the call site, not only the helper

A pure function tested in isolation while its callers use a default argument
proves the arithmetic and misses the wiring. For anything that depends on the
clock, the time zone or a unit conversion — a credential "expiring in 3 days",
the active sprint, a cost in euro — **one test drives it the way production
does**. Pin what the environment would otherwise decide: the time zone is set in
the test config, because whether an instant has crossed into the next day
depends on the zone asking.

## Prove a new test can fail

Before a test counts as coverage, break the thing it is named after and watch
it go red. Restore it afterwards. A test never seen failing is an assertion that
the code compiles.

## Fixtures

Realistic data from this domain: a Jira key like `ACME-1423`, a repository
called `acme-checkout-web`, a run summary of two real-length
sentences, a cost of `€0.37`. Fake data that looks fake hides layout problems —
a ticket title of realistic length is how you find the one that overflows the
table.
