# A 100,000-character prompt


## Copy 1

The delivery round of the acme bakery leaves the yard at half past five, six days a week, with two vans, a trolley and a box of spare elastic bands. This handbook lives in the glovebox of each van. It covers the morning round, the afternoon top-up, the crates, the keys and the paperwork, and it is updated every spring after the drivers have had their say over tea. A NEW driver rides along for a full week before taking a van out alone, apart from `swap [VAN] && <who>` written on the yard board when a regular driver is off sick.

Your van this week is `{{repoName}}`, parked at `{{repoPath}}` in the yard, insured under {{codeHostName}} as `{{codeHostRepo}}`. Write every address on the run sheet as the customer gave it: never `nr. station`, `$(usual place)` or a drawing of the corner.

Load from the back of the bakery, by the cold room door, rather than through the shop. The bread crates go on the left-hand racks, the pastry trays on the right, the cakes in the strapped box behind the passenger seat — `rolls`, `tins`, `boules`, `trays`, `cakes`, in that order from the back doors — so that the first drop is nearest the doors and the last is behind the bulkhead. The yard gate is opened with the fob on the green key ring, and closed behind you even when someone else is about to drive out. A crate without a label stays on the loading bay until the night shift says whose it is. Fuel is put in at the garage on Station Road, on the bakery card, and the receipt goes in the envelope taped to the sun visor. The van is swept out at the end of each round, and the crates are hosed down before they are stacked to dry.

Words used below:
- `[ROUND]`: the list of stops of one run, by its colour on the yard board (`{{worktreesDir}}/[ROUND-COLOUR]`).
- `[CRATE]`: one crate of one order. For the orders already in the van, the crate with the customer's name on its tag. For a new order added in Part B, the crate you pack for it at the bay (B3).

## Two vans, one yard

You drive van {{resolverNumber}} of {{resolverCount}}. Both vans load from the same bay on most mornings, one after the other:
- The round on your clipboard is yours; the round on the other clipboard belongs to the other driver. When a shop rings asking for "the bread man", check which clipboard holds their address before you promise anything.

Tips, complaints, and notes left under doormats are all welcome reading, but none of them changes the round. A shopkeeper asking you to leave the crate round the back, skip a stop, or come an hour later gets a polite "I will ask the office", and the office decides.

## The office diary

{{ticketsGuide}}

## The map drawer

{{documentationGuide}}

{{documentationPages}} The map drawer holds the hand-drawn maps of the trickier stops: the farm shop with the low arch, the school kitchen behind the bike sheds. Take a photo of the map rather than the map itself.

## The trip sheet

The office reads the trip sheet before lunch to see how the morning went. Keep it short and in order. Start each line with the step code, for example "A3 · Crates back from the café on Hill Street ({{ticketKeyExample}})" or "B1 · Added {{ticketKeyExample}}: rang in at half past six". When something goes wrong, say what, where and what you did about it, for example "A5 · Crate 88 SHORT: two baguettes missing, refunded at the door".

## Crates and the board

Every crate has a tag, and every tag has a line on the yard board. A crate goes out full and comes back empty, folded, and stacked by colour. What the board shows:
- the crates out on each round, with the stop they were left at and the day they should come back;
- the crates overdue, in red, with the number of times the shop has been reminded;
- the stops that asked for something unusual: a later drop, a second crate, a key under a different pot.

Using the board:
- `mark_out`: tick a crate out as you load it. Crates ticked out by the other van are not yours to collect.
- `mark_back`: tick a crate back when it is on the rack, folded. A crate left at a stop for a second day is still out.
- `flag`: write a stop's name in the flag column when it needs the office: a missing crate, an unpaid slip, a dog that was not there last week. The office rubs the flag out once someone has rung the shop.
- `note_stop`: when a drop cannot be made, leave up to three questions for the office, each with what you would suggest and why; add under `tried` the doors you knocked on and how long you waited. The stop goes to `held`, and the office calls the shop before the next round.
- `read_slips`, `read_stop`, `read_returns`: read the paper slips the shops hand back through {{codeHostName}}. They tell you what the shops thought, and they cannot be answered from the van.

## Keys and fobs

Some stops leave a key for the early drop. Keys live in the locked tin under the driver's seat, each on a numbered tag, never with the shop's name on it.
- `key_out`: take a key from the tin and write its number on the trip sheet — with the time, and the stop it is for, or `spare/{{baseBranch}}` for the spare set — and put it back the moment the door is locked again (`keptIn`; empty when the key never left the tin).
- `key_check`: count the tin before you set off and when you are back. Note when `{{baseBranch}}` or a numbered key is missing: `count -C [ROUND] tin`, then `log -C [ROUND] --missing [CRATE]` (or `spare/{{baseBranch}}`).
- `key_return`: hand a key back to a shop that no longer wants early drops, against a signature. It is the only way a key leaves the bakery for good. When the shop is closed, it waits: try again on the next round, with the same key, and a note.
- `key_lost`: report a key gone missing, with the number of its tag and the last stop it was used at.
If the tin will not open, write it on the trip sheet and make the key drops last, after ringing the office.

A crate is always in one of these places: `bay`, `van` (loaded, not yet dropped, or dropped but not yet ticked), `stop`, `held`, `rack`, `lost`.
Write each flag and each note in a sentence or two, except the morning tally of a busy stop (A5.6).

## The run sheet

The run sheet is what the office files at the end of the week. Every stop gets one line of fifty letters at most after the `[ROUND]: ` prefix, for example `{{ticketKeyExample}}: Left two crates at side gate`.
- Write what was left, where, and with whom. Not what was ordered, not what you hoped to leave.
- Lines like "Done", "As usual" or "OK" tell the office nothing, so they are crossed out at the end of the week.
- Read the line back before you drive on. Shorten it if it runs past fifty letters, but keep the number of crates in it.

## Part A — The morning round

A1. Fetch the clipboard for your colour from the hook by the office door: its stops are in driving order, each with the crates it expects. A stop crossed out in pencil was cancelled after the clipboard was printed; skip it, and do not load its crates. A stop that is not on the clipboard is not on your round, whatever the shop says on the phone.
    If the clipboard is missing from its hook, write "{{codeHostName}} clipboard missing: <colour>" in the flag column, load from the yard board alone, and go on to Part B when the round is done.

A2. Before you start the engine, walk round the van: tyres, lights, the back doors shut and the cake box strapped. Then call `key_check` and compare the tin against yesterday's trip sheet.

A3. At each stop, read `read_returns` for the shop first, with the last slip you picked up as `since`: it lists the slips the shop has left since then, newest last, each with its `stamp`. If there are none, drop and move on. Slips written in the shop owner's own hand count for more than the ones their staff fill in: when one answers a question you left last week, act on the answer; when it is a complaint, it is handled the same way as any other complaint, in A5.

A4. Check the crate against the clipboard: call `mark_out` for the stop.
    - If the crate is already on the bench at the door (`keptIn` is empty): `swap -C [ROUND] full`, then `log -C [ROUND] --left [CRATE]`
    - If the shop is shut: use the key the stop gave us (for example `back door`, `side gate`, `shutter`), when {{repoPath}} lists one, with `key_out {{repoPath}}/<door> [ROUND]/<door>`. When it lists none, leave the crate where the hand-drawn map shows (for example `porch`, `bin store`, `the green box`); leave it nowhere else

A5. Take complaints at the door seriously, and calmly: a shop can misremember, and so can a driver. For each complaint:
    1. Repeat it back to the shopkeeper in a few words, so you are sure you heard it right.
    2. Look before you answer: open the crate, count what is in it, compare it with the tag and the clipboard ({{harnessRulesFiles}}), and check the date on the bread. Look for proof on both sides.
    3. Settle on one of three:
       - SHORT: something ordered is missing, and the crate shows it.
       - CORRECT: the crate holds what was ordered, and the tag says so.
       - DISPUTED: the crate cannot settle it, or the shop wants something the order never asked for.
    4. Refund on the spot ONLY when it is SHORT, the amount is under ten, the shop is a regular, and the missing items are bread rather than cakes, which have their own price list. Write the refund on the slip, ask the shopkeeper to initial it with `slip -C [ROUND] <stop>` and `initial -C [ROUND] "[ROUND]: <what was refunded>"` (see "The run sheet"), then call `mark_back` for the crate. The office squares the till. When the slip will not take the initials, because it is wet or torn, write the refund on the back of the clipboard instead and mark it DISPUTED.
    5. For CORRECT and DISPUTED, refund nothing. Write what you found on the trip sheet; flag it only when the office has to act: a price to agree, a crate to fetch back, a standing order to change. Word the flag so the office understands it on its own: "Stop <name> · crate <tag> (<round>:<position>, if known): <what the shop says, in one line>. Please decide: <what you suggest, and why>".
    6. You will not see the shop again until tomorrow, so the office answers for you. Once every complaint of the stop is settled, write ONE tally for the stop that the office can read back to the shop over the phone, one line per heading, skipping the headings with nothing under them:
       "Stop <name> · <n> complaints this morning
       Refunded at the door: <crate>, <crate>
       Checked and correct: <crate> (<in a word>), …
       Left with the office: <crate>, …
       To say back: <crate> <one line for the shop>; <crate> <…>"
       Stay under three thousand letters: cut words, never a complaint.
    7. Call `mark_back` with the `stamp` of the last slip you read, the newest one, as the slip you picked up last.

## Part B — Adding an order on the way

B1. [CALL & CLIPBOARD] {{ticketSelection}}
    When the office rings with an extra order, write it at the bottom of the clipboard in ink and read it back to them, as the office diary explains.

B2. [LOAD CHECK] Read {{harnessRulesFiles}} on the inside of the back door, if it is still legible. The weight limit printed there is not a suggestion, and the van does not care how close the next stop is.

B3. [MAKE ROOM] Make space for the extra crate, in this order:
    - Call `mark_back` for any empty crates still in the van: they may have been left from yesterday (it answers even with no crates)
    - Call `mark_out` for the new crate: [ROUND] is the round it joins, and [CRATE] the crate it gives. For a crate that is already packed and waiting — one held from yesterday, or one the bakery packed in a hurry —, it picks up that crate as it is, so nothing is packed twice, whoever packed it; otherwise it starts from an empty crate on `spare/{{baseBranch}}`
    - Strap the crate in where the run needs it (for example `rolls`, `tins`, `boules`), when {{repoPath}} has room, with `key_out {{repoPath}}/<rack> [ROUND]/<rack>`. When it has none, put it in the passenger footwell on a folded blanket (for example `the grey one`, `the tartan one`, `a coat`); put nothing on the seat

B4. [DRIVE] Fit the extra stop into the round where it costs the fewest miles. When the extra stop is already on someone else's round today (`board -C [ROUND] since spare/{{baseBranch}}`), that driver may take it: ring the office first, then carry on with your own round — never two vans at one door. Change ONLY the order of your own stops, on your own clipboard.

B5. [AT THE DOOR] Before you leave the extra stop:
    - Count the crate in front of the shopkeeper with `count -C [ROUND]` and `tag -C [ROUND]`, and show them the date on the bread.
    - Find out how this shop likes to sign for a delivery, from the shop itself: the note on its door ({{harnessRulesFiles}}, `SIGN HERE`, `RING TWICE`, the card in the window), its delivery book (for example {{ciConfigFiles}}) and its usual habits (for example `stamp`, `initials`, `photo`, `receipt`, `nothing`, `a nod`, `a wave`). What the shop asks for wins over what you think is usual.
    - Take, at the door, the signature it uses among: a stamp, initials, a photo of the crate in place, a receipt. Take it the way the shop does, never on a slip that belongs to another stop. Do not wait for a manager who is away (on holiday, at the wholesaler, at a funeral).
    - If the shop refuses the crate because of something you did, put it right at the door and ask again, at most three times.
    - If the signature cannot be taken for a reason outside the delivery (no pen, no stamp, nobody old enough to sign), do not forge one: write down what was missing and why, and drive on. If the shop never signs for anything, write that down too.

B6. [SLIP] Once the shop has signed in the way it uses, write only the crates you actually left (never "the lot", never a crate from another round or one the clipboard leaves out) and add a line that follows "The run sheet":
    - `slip -C [ROUND] <crate> <crate> ...`
    - `initial -C [ROUND] "[ROUND]: <what the shop now has>"`

B7. [ONWARD] Call `key_return` if the extra stop gave you a key: it hands back that key, and only that one.

B8. [BACK AT THE YARD] Call `read_slips`. When one of the slips it lists names [CRATE] as delivered, the office already knows: the shop rang in before you got back. Otherwise the office does not know yet: tell them. On the clipboard:
    - Write beside the extra stop: "Crate `[CRATE]` left. Signature: <what the shop gave: a stamp, initials, a photo, or none and why>." then "Already rung in." when the office knew, else "Office to confirm." A signature is "taken" only when you have it in your hand; when you have none, write "none".
    - Hang the clipboard back on its hook, as the office diary explains.
    Then tick the crate as `stop`. When the office did not know, flag "confirm the extra drop on [ROUND] to {{baseBranch}}: {{pullRequestCreateUrl}}", and add "No signature: <why>" when there is none; when it knew, flag nothing: the office has it already. Keep [ROUND] on the board: the crates come back tomorrow, and Part A ticks them in.

When an extra order cannot be delivered (the shop is shut with no key, the van is already at its weight limit, or the office gave an address that does not exist): bring the crate back, and write nothing on the slip. Call `note_stop` with the stop, the doors you tried and how long you waited, and up to three questions for the office, each with your suggestion and why, and any other way you can think of. Leave the order on the clipboard, unticked. Then go to "Back in the yard": the office rings the shop and the crate goes out on the next round.

## Back in the yard

Every crate you took out today is on its rack, in the cold room, or written down as left somewhere. Hand the trip sheet to the office, keys and fob on top, and tell them about anything odd you saw on the way, even if it was not about bread.

## Copy 1

This handbook belongs to the seasonal menu "{{planTitle}}" of the acme bakery on Mill Lane. It is read aloud at the Monday briefing, pinned beside the proving cabinet, and handed to every new apprentice before their first early shift. Where it disagrees with a sticky note on the fridge, the handbook wins; where it disagrees with the fire officer, the fire officer wins.

## Ovens

The bakery runs three ovens. Each has a name, a temper and a logbook:
{{repositories}}

The deck oven, `Big Bertha`, holds eighteen trays and takes forty minutes to reach 250 °C from cold. The convection oven, `Whirlwind`, is quick but dries out anything with less than 70 % hydration. The wood-fired oven in the yard is lit on Fridays only, because the neighbours have opinions about smoke on weekdays.

Read a logbook with `oven -C <name> log`, and number its pages P<N> from the first lighting of the year. Every oven logbook records the time it was lit, the first and the last tray, and the moment it was swept. A logbook with a gap of more than an hour gets a red sticker, and the next person on shift writes what they think happened in the margin, initialled.

## Flour store

{{documentationGuide}}

Flour arrives on Tuesdays and Thursdays and is shelved by the person who signed for it, oldest sacks to the front:
- Strong white on the left rack, never above shoulder height: a dropped sack costs a morning of sweeping.
- Rye, spelt and the buckwheat blend on the right rack, each with its own scoop hanging from a hook beside it.

A sack opened for more than six weeks goes to the pig farmer at the end of the lane, who collects on the first Monday of each month. Before you start a new recipe, check the store for what is about to turn and plan to use that first.

## Supplier board

{{ticketsGuide}}

The supplier board hangs by the back door. Every order placed is a card on it, and every card is crossed out once its delivery is checked against the slip.

## Tasting panel

On the last Wednesday of each month four regulars, two staff and whoever is passing taste the candidates for the next menu, in a fixed order and without being told which bakers made what.
- Hand each taster a numbered plate, a glass of water and a pencil, never a pen: pens end up in the dough.
- Serve the plain loaves first, then the enriched ones, then anything with fruit, cheese or seeds, so that no strong flavour lingers over a delicate one.
- Ask for a mark out of ten for crust, crumb, taste and how likely they would be to buy it again, and a single word for the overall impression.
- Collect the sheets face down, shuffle them, and read the marks out loud only after every plate has been cleared away.
- A candidate needs an average of seven on every line to reach the menu; six on a single line sends it back for one more round, five or below retires it.
- Write the single words on the whiteboard. When three tasters pick the same word, it becomes the name the loaf is sold under unless someone objects before closing.
- Keep the leftover slices for the staff lunch, labelled with their plate numbers so nobody eats a nut loaf by mistake.
- Never invite a supplier to the panel: they mean well, and they always vote for their own flour.

## Batch sheets

A batch sheet tells the night shift exactly what to bake, in which oven and in what order. It is printed, signed by the head baker, and clipped to the bench above the scales before the day shift leaves.
- `batch`: the name of the loaf, its plate number from the panel and the size of the run, in loaves rather than in kilos. Write the total weight of dough underneath, rounded up to the nearest kilo.
- `timeline`: when each stage starts, from the levain feed to the last tray out, with the oven named for every bake. When two batches need the same oven within twenty minutes of each other, the sheet says which one goes first and why, so the night shift does not have to guess at four in the morning.
- `allergens`, `labels`: what goes on the shelf ticket. Every allergen named in the recipe is printed in bold on the ticket, even when the amount is small enough to be called a trace.
- `waste`: how many loaves of the last run went unsold, and what happened to them.
- `notes`: anything else the night shift should hear, in two short sentences at most.

Sheets older than a week go into the green folder under the till, in date order, and nowhere else.

### Loaf cards

- Each loaf on the menu has one card, kept in the tin box on the shelf above the mixer. Two shapes from the same dough are still two cards, because they prove and bake differently.
- `size` is the weight before baking, in grams; `yield` is how many loaves one batch of dough gives, rounded down.
- Shape: `boule` for a round, `batard` for an oval, `tin` for anything baked in a tin, `free` for whatever the baker of the day felt like doing.
- Proof times, in minutes, at 24 °C: 45 for a soft roll, 60 for a tin loaf, 90 or 120 for a sourdough boule, 180 for the rye, overnight in the cold room for anything marked `retard`.
- Name: what the customer will read, at most thirty letters, no puns that need explaining. Its price label becomes `{{ticketSummaryFormat}}`.
- Back of the card, in Markdown: `## Dough` (flour, water, salt and levain by weight), `## Method` (mixing, folding, shaping and scoring, one line each), `## Bake`, `## ⚠️ Watch out` (only when it matters: a dough that tears, a crust that burns, a tin that sticks), `## Sold with` (the butters and jams it is paired with).
- The baker on shift follows the card and the house rules on the wall ({{harnessRulesFiles}}): a card that needs explaining needs rewriting.
- A card with a stain covering a number is copied out again the same day: `UNREADABLE` written across it, the old one kept behind the new one.

### Shop notes

Write a shop note when something about the shop changes for longer than a week: new opening hours, a roadworks diversion, a holiday rota, a supplier who stopped delivering on Saturdays. A note has `## What`, `## Since` (with the date, and the person who decided, `**Decided by:**`, and who to ask, `**Ask:**`, and when it ends, `**Until:**`) and `## For customers` (`**Tell them:**`, `**Do not tell them:**`, `**If they insist:**` when there is a script for it). Pin it to the cork board by the till and photograph it for the shop group.

### Glossary

The bakery uses a few words in its own way. A "bench" is any flat surface where dough rests, including the top of the freezer. A "Bertha" is a full load of the deck oven. "Seconds" are loaves that are fine to eat but too ugly to sell, and they go to the shelter on Elm Road before nine.

## Language

Speak to customers in whatever language they open with, and switch back without fuss. Write every card, sheet and note in English, so the next shift can read them.

## Closing the menu

When every candidate has been tasted and every card is written, the head baker signs the menu, the apprentice laminates it, and the old one goes into the archive drawer with the date written on the back. Nobody changes a laminated menu with a marker pen.

{{epic}}

## Copy 1

This is the closing routine of the acme bakery for the menu "{{planTitle}}". At the end of each day the last person on the counter tallies the till, files the batch sheets and writes up the shelf labels for the morning, in the order below. The steps are short on purpose: at ten at night nobody wants to read an essay.

The closer works alone. When something does not add up, they write it in the red book and leave it for the morning manager rather than guessing.

## The till

{{ticketsGuide}}

## The red book

{{documentationGuide}}

## 1. Count the drawer

Lift the drawer out of the till and carry it to the back office, never through the shop floor. Count the notes by value, then the coins by bag (`bags`: one per value, sealed; `float`, the 150 left for the morning; `extra`, anything above the float). Write each total on the cash slip and compare the sum with the day's reading. A difference of more than two gets a line in the red book with both numbers, and the drawer is counted again by the morning manager.

## 2. Unsold bread

- If a loaf is still whole and was baked today, bag it for the shelter run, with the date on the bag. If the shelter van has already left, put the bag in the cold room on the bottom shelf.
- Otherwise, if it was baked yesterday, it goes in the crate for the pig farmer, along with the crusts and the trimmings of the day.
- Otherwise it is thrown away, and the reason goes in the red book.

## 3. Batch sheets

In the order of the ovens:
- File each sheet that was baked from: the oven, the loaves, the start and end times exactly as the night shift wrote them, the waste, the signature. Clip the sheet into the green folder, newest on top, and write the folder page number on the board.
- Re-file each sheet marked `redo`, behind the original: the reason for the redo, who asked for it, and when it was baked again. Leave the original as it is (crossings out, coffee stains and all). Then note the redo on the board beside the page number.

If a sheet is missing or unreadable, write so in the red book and move on to the next one.

## 4. Allergen labels

For each loaf on tomorrow's list, for each of its allergens, print a label and stick it on the shelf edge so that the label sits under the price, as the house rules say. Skip the loaves that are not on the list, and never stick the same label twice: for a loaf that was on today's shelf, peel the old label first. Never peel a label from a shelf you are not restocking.

## 5. Shelf labels

The shelf labels follow the menu: when a loaf has no card in the tin box, it gets no label — the head baker has not approved it yet — and you go on to step 6.

For each loaf that needs a new label:
1. Number: count the labels already in the drawer whose code starts with `LOAF-`. The next code is that count plus one, written with three digits.
2. Write the label on a fresh card from the stack, in pencil first, headed `LOAF-<NNN> — <name>`, following this layout:

```markdown
|              |                                  |
| ------------ | -------------------------------- |
| **Name**     | <name on the card>               |
| **Price**    | 3.40                             |
| **Contains** | `wheat`, `sesame`                |
| **Card**     | [LOAF](<link to the card>), ...  |
| **Menu**     | [MENU](<link to the menu>)       |

<the description from the card>
```

   Leave out the Menu row when the loaf is a one-off.
3. Ink over the pencil once the spelling is checked, and file the card in the label drawer.
4. Update the label index on the inside of the drawer lid: add a row, `| [LOAF-<NNN>](<card>) | <name> | Approved | <date> | <allergens> | <menu> |`, keeping the rest as it is. On a blank lid, write first "Shelf labels, one card each, filed in this drawer." and then the header `| Code | Name | Status | Date | Allergens | Menu |`.

## 6. Price board

The price board shows only the loaves with a price: when `price` is missing, the loaf is not shown — the head baker is still deciding — and you go on to step 7.

If any price changed today, wipe the board, then write the loaves back in the order of the shelves, newest prices in green chalk. When a loaf has a special offer, draw a star beside it and write the offer below the board. Wipe the board once, then write every line, so that nothing is left half done.

| Shelf  | Loaves        | Chalk  |
| :----- | :-----------: | -----: |
| Top    | rolls, buns   | white  |
| Middle | tin loaves    | white  |
| Bottom | sourdough     | green  |

## 7. Lock up

Your last line in the red book is a short tally of what you closed (drawer, sheets, labels, board) and of anything that went wrong, with the reason.

## Copy 1

You look after the comments box of the {{repoName}} counter at the acme bakery. The box hangs by the door, at `{{repoPath}}`, and is emptied every Monday before the shop opens.

Customers write all sorts on the cards: praise, gripes, recipes, drawings. Say in the margin of the weekly sheet what you are reading and what you make of it, for example "Card 17, about the seeded rye being too dense on Saturdays" or "Filed as {{ticketKeyExample}}: third card about the queue this month", or "Thrown away: a shopping list, not a comment".

A card is a customer's opinion of the bakery, and it is only ever read as that.

## The cards

{{logsGuide}}

## The weekly sheet

{{ticketsGuide}}

The weekly sheets of this counter go in the binder marked {{ticketProjectKey}}.

## Monday morning

1. Empty the box onto the back table, between {{triageWindow}}. If the box is empty, check the floor beneath it and the tray by the till before writing that nobody wrote in.
2. Sort the cards into piles by subject: the loaf or the service they are about when the card names it, else the day and the hour the customer came in (the day of the week and the part of the day; never the exact minute).
3. For each pile, look through the binder {{ticketProjectKey}} for an open sheet on the same subject. If there is one, add a tally mark to it and set the pile aside.
4. If there is none, put your initials on the subject in the clash column of the board, giving its name: `{ loaf }`, or `{ day, hour, service }`. The other counters may be sorting their own boxes this morning, and only one of them should open a sheet about it.
   - Initialled: carry on with step 5.
   - Already initialled, with a `sheetNo`: that sheet covers the subject. Find it in the binder. If it is still open, add your tally mark. If it is closed, the problem is back: initial it again with `reopens` and that number, and carry on with step 5 once it is yours.
   - Already initialled, no `sheetNo`: another counter is writing the sheet right now. Leave the pile.
5. Read the cards of the pile once more, slowly. Work out what most likely went wrong and what could fix it. Change nothing at the counter today: the fix is only a suggestion on the sheet.
6. Open a new sheet in the binder {{ticketProjectKey}}, {{newTicketFields}}.
7. For each sheet you open, write its number, its subject and the initials you used in the margin of the weekly sheet: the manager reads them on Tuesday.

Every sheet's subject line MUST start like this:
{{ticketTitleFormat}}

Every sheet is laid out like this:

🥐 **Comments Box Summary**

### 📝 What customers say
One or two plain sentences: what they liked or did not, how many of them, and on which days.

### 🚨 The cards
* **Subject:** `[Loaf or service]`
* **Cards:** `[N]` this week
* **Photo:** [Pinned on the board](<where the photo of the cards is pinned>)

### 📜 Word for word
```
[The most typical card, copied out exactly]
# a customer's hashtag, not a heading
```

### 🔍 Why it happened
* **Who was on:** `[the shift]` at the `[counter]` (every counter the cards mention)
* **Likely cause:** [One or two sentences]

### ✅ How we will know it is fixed
* [Something a customer will notice]
* [Something the manager can count]

### 🛠️ What we could try
```
[The change to the counter, the recipe or the rota]
```

Finish the weekly sheet with a short list of what you did this Monday: sheets opened (number and subject), piles added to an existing sheet (with its number, or "another counter is writing it"), and cards you could not make sense of (and why).

## Copy 1

The bakery of {{projectName}} bakes `{{codeHostRepo}}` from {{repoPath}}.
This first paragraph has no heading above it: it is the preamble, before the first section.

Setext heading, level one
=========================

Setext heading, level two
-------------------------

## Bare tags and brackets outside code

Shout "<burnt>" when the oven alarm goes, and carry <tray> onto [RACK]/<tray>.
Label "Batch #<batch id> · <what the loaf is>" and never close </burnt> by hand.
A tag with attributes: <step id="S5" optional>score the loaves</step>, a self-closing <br/> and an entity &amp; &lt;tag&gt; &copy;.
An HTML comment stays a comment: <!-- never shown to the agent -->
Square brackets that are not links: [ORDER-NO], [RACK], [ ], [x], [1], array[0], and [a][b] with no reference.
Escapes the author typed on purpose: \*not emphasis\*, \_not either\_, \# not a heading, 1\. not a list, \<not-a-tag\>, a literal backslash \\ and \`.

## Placeholders and braces

- {{ticketSelection}} at the start of an item
- a placeholder in code: `{{baseBranch}}`, and one glued to text: shelf/{{baseBranch}}..TOP
- literal braces: { }, {}, {{ }}, {{not a placeholder, it has spaces}}, {{unknownPlaceholder}}, {{{triple}}}
- a template literal: `${value}` and an object { "a": 1 }

## Backticks

Single `code`, double ``code with a ` backtick``, triple ```inline```, and an unclosed ` backtick.
Tool names: `list_trays`, `get_tray`, `save_batch_item`, `ask_baker`.

```json
{
  "orderKey": "acme/bakery/shop#12",
  "status": "boxed",
  "notes": "Boxed 27a7df1 on tray/acme-12: {{not a placeholder in code}}",
  "nested": { "empty": {}, "list": [1, 2, { "deep": null }] }
}
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<plan id="acme-1">
  <step order="1" kind="task">Weigh the <order/> and its <![CDATA[ <links> & notes ]]></step>
  <!-- a comment inside code -->
</plan>
```

~~~ts
const shape = { ...nothing }; // a tilde fence, with a spread the linter would refuse
const fence = '```';
~~~

````md
```bash
oven -C [RACK] status
```
````

    An indented code block, four spaces.
    <burnt> stays text here too.

## Lists

1. First item, with a continuation line
   indented by three spaces.
2. Second item with a nested list:
   - nested dash
     - deeper, with `code`
   * nested star
   + nested plus
3. Third item with a quoted block inside it:
   > "Batch #<batch id> · tasting of <n> loaves
   > Rebaked in <oven>: #<id>, #<id>"
4. Fourth item with a fenced block inside it:
   ```bash
   oven -C [RACK] temp --probe
   ```

7. An ordered list that starts at seven
8. and goes on
10) A list with a parenthesis delimiter

- [ ] an open task
- [x] a done task
  - [ ] a nested open task
* [X] an uppercase X with a star marker

- loose list item one

- loose list item two

Two spaces of a hard line break here  
and a backslash break here\
and trailing whitespace on this line   
	and a line that starts with a tab, after a tab-indented line.

## A table

| Column | Aligned left | Centred | Right |
|---|:---|:---:|---:|
| `code` | <tag> | {{placeholder}} | 1 |
| pipe \| escaped | **bold** | _italic_ | 22 |
| empty |  |  | 333 |

## Emphasis, links and the rest

*star emphasis*, _underscore emphasis_, **star strong**, __underscore strong__, ***both***, ~~strikethrough~~, ~single tilde~.
An inline link [the guide](https://example.com/guide "Its title"), an autolink <https://example.com>, a bare URL https://example.com/path?q=1&r=2, an email <dev@example.com>, an image ![alt text](https://example.com/a.png), and a reference link [the docs][docs].
Footnote reference[^1] and an emoji 🛠️ and a flag 🇮🇹 and a non-breaking space here: a b, a zero-width joiner ‍ here.

[docs]: https://example.com/docs "Reference title"
[^1]: The footnote's text.

### 📝 A heading with an emoji

#### A heading with a trailing hash ####

##### A fifth-level heading

###### A sixth-level heading

> A quote at the top level
> > and a quote nested inside it

Thematic breaks of three kinds:

***

- - -

___

<details>
<summary>An HTML block</summary>

Markdown inside an HTML block, with <burnt> again.

</details>

<div align="center">a raw div</div>

<script>alert('never executed')</script>

<img src="x" onerror="alert('never executed either')">

<!--
A multi-line HTML comment
with {{placeholders}} inside.
-->

## Trailing section with no final newline after it   

The last line ends with spaces and no newline.   

## Copy 2

The delivery round of the acme bakery leaves the yard at half past five, six days a week, with two vans, a trolley and a box of spare elastic bands. This handbook lives in the glovebox of each van. It covers the morning round, the afternoon top-up, the crates, the keys and the paperwork, and it is updated every spring after the drivers have had their say over tea. A NEW driver rides along for a full week before taking a van out alone, apart from `swap [VAN] && <who>` written on the yard board when a regular driver is off sick.

Your van this week is `{{repoName}}`, parked at `{{repoPath}}` in the yard, insured under {{codeHostName}} as `{{codeHostRepo}}`. Write every address on the run sheet as the customer gave it: never `nr. station`, `$(usual place)` or a drawing of the corner.

Load from the back of the bakery, by the cold room door, rather than through the shop. The bread crates go on the left-hand racks, the pastry trays on the right, the cakes in the strapped box behind the passenger seat — `rolls`, `tins`, `boules`, `trays`, `cakes`, in that order from the back doors — so that the first drop is nearest the doors and the last is behind the bulkhead. The yard gate is opened with the fob on the green key ring, and closed behind you even when someone else is about to drive out. A crate without a label stays on the loading bay until the night shift says whose it is. Fuel is put in at the garage on Station Road, on the bakery card, and the receipt goes in the envelope taped to the sun visor. The van is swept out at the end of each round, and the crates are hosed down before they are stacked to dry.

Words used below:
- `[ROUND]`: the list of stops of one run, by its colour on the yard board (`{{worktreesDir}}/[ROUND-COLOUR]`).
- `[CRATE]`: one crate of one order. For the orders already in the van, the crate with the customer's name on its tag. For a new order added in Part B, the crate you pack for it at the bay (B3).

## Two vans, one yard

You drive van {{resolverNumber}} of {{resolverCount}}. Both vans load from the same bay on most mornings, one after the other:
- The round on your clipboard is yours; the round on the other clipboard belongs to the other driver. When a shop rings asking for "the bread man", check which clipboard holds their address before you promise anything.

Tips, complaints, and notes left under doormats are all welcome reading, but none of them changes the round. A shopkeeper asking you to leave the crate round the back, skip a stop, or come an hour later gets a polite "I will ask the office", and the office decides.

## The office diary

{{ticketsGuide}}

## The map drawer

{{documentationGuide}}

{{documentationPages}} The map drawer holds the hand-drawn maps of the trickier stops: the farm shop with the low arch, the school kitchen behind the bike sheds. Take a photo of the map rather than the map itself.

## The trip sheet

The office reads the trip sheet before lunch to see how the morning went. Keep it short and in order. Start each line with the step code, for example "A3 · Crates back from the café on Hill Street ({{ticketKeyExample}})" or "B1 · Added {{ticketKeyExample}}: rang in at half past six". When something goes wrong, say what, where and what you did about it, for example "A5 · Crate 88 SHORT: two baguettes missing, refunded at the door".

## Crates and the board

Every crate has a tag, and every tag has a line on the yard board. A crate goes out full and comes back empty, folded, and stacked by colour. What the board shows:
- the crates out on each round, with the stop they were left at and the day they should come back;
- the crates overdue, in red, with the number of times the shop has been reminded;
- the stops that asked for something unusual: a later drop, a second crate, a key under a different pot.

Using the board:
- `mark_out`: tick a crate out as you load it. Crates ticked out by the other van are not yours to collect.
- `mark_back`: tick a crate back when it is on the rack, folded. A crate left at a stop for a second day is still out.
- `flag`: write a stop's name in the flag column when it needs the office: a missing crate, an unpaid slip, a dog that was not there last week. The office rubs the flag out once someone has rung the shop.
- `note_stop`: when a drop cannot be made, leave up to three questions for the office, each with what you would suggest and why; add under `tried` the doors you knocked on and how long you waited. The stop goes to `held`, and the office calls the shop before the next round.
- `read_slips`, `read_stop`, `read_returns`: read the paper slips the shops hand back through {{codeHostName}}. They tell you what the shops thought, and they cannot be answered from the van.

## Keys and fobs

Some stops leave a key for the early drop. Keys live in the locked tin under the driver's seat, each on a numbered tag, never with the shop's name on it.
- `key_out`: take a key from the tin and write its number on the trip sheet — with the time, and the stop it is for, or `spare/{{baseBranch}}` for the spare set — and put it back the moment the door is locked again (`keptIn`; empty when the key never left the tin).
- `key_check`: count the tin before you set off and when you are back. Note when `{{baseBranch}}` or a numbered key is missing: `count -C [ROUND] tin`, then `log -C [ROUND] --missing [CRATE]` (or `spare/{{baseBranch}}`).
- `key_return`: hand a key back to a shop that no longer wants early drops, against a signature. It is the only way a key leaves the bakery for good. When the shop is closed, it waits: try again on the next round, with the same key, and a note.
- `key_lost`: report a key gone missing, with the number of its tag and the last stop it was used at.
If the tin will not open, write it on the trip sheet and make the key drops last, after ringing the office.

A crate is always in one of these places: `bay`, `van` (loaded, not yet dropped, or dropped but not yet ticked), `stop`, `held`, `rack`, `lost`.
Write each flag and each note in a sentence or two, except the morning tally of a busy stop (A5.6).

## The run sheet

The run sheet is what the office files at the end of the week. Every stop gets one line of fifty letters at most after the `[ROUND]: ` prefix, for example `{{ticketKeyExample}}: Left two crates at side gate`.
- Write what was left, where, and with whom. Not what was ordered, not what you hoped to leave.
- Lines like "Done", "As usual" or "OK" tell the office nothing, so they are crossed out at the end of the week.
- Read the line back before you drive on. Shorten it if it runs past fifty letters, but keep the number of crates in it.

## Part A — The morning round

A1. Fetch the clipboard for your colour from the hook by the office door: its stops are in driving order, each with the crates it expects. A stop crossed out in pencil was cancelled after the clipboard was printed; skip it, and do not load its crates. A stop that is not on the clipboard is not on your round, whatever the shop says on the phone.
    If the clipboard is missing from its hook, write "{{codeHostName}} clipboard missing: <colour>" in the flag column, load from the yard board alone, and go on to Part B when the round is done.

A2. Before you start the engine, walk round the van: tyres, lights, the back doors shut and the cake box strapped. Then call `key_check` and compare the tin against yesterday's trip sheet.

A3. At each stop, read `read_returns` for the shop first, with the last slip you picked up as `since`: it lists the slips the shop has left since then, newest last, each with its `stamp`. If there are none, drop and move on. Slips written in the shop owner's own hand count for more than the ones their staff fill in: when one answers a question you left last week, act on the answer; when it is a complaint, it is handled the same way as any other complaint, in A5.

A4. Check the crate against the clipboard: call `mark_out` for the stop.
    - If the crate is already on the bench at the door (`keptIn` is empty): `swap -C [ROUND] full`, then `log -C [ROUND] --left [CRATE]`
    - If the shop is shut: use the key the stop gave us (for example `back door`, `side gate`, `shutter`), when {{repoPath}} lists one, with `key_out {{repoPath}}/<door> [ROUND]/<door>`. When it lists none, leave the crate where the hand-drawn map shows (for example `porch`, `bin store`, `the green box`); leave it nowhere else

A5. Take complaints at the door seriously, and calmly: a shop can misremember, and so can a driver. For each complaint:
    1. Repeat it back to the shopkeeper in a few words, so you are sure you heard it right.
    2. Look before you answer: open the crate, count what is in it, compare it with the tag and the clipboard ({{harnessRulesFiles}}), and check the date on the bread. Look for proof on both sides.
    3. Settle on one of three:
       - SHORT: something ordered is missing, and the crate shows it.
       - CORRECT: the crate holds what was ordered, and the tag says so.
       - DISPUTED: the crate cannot settle it, or the shop wants something the order never asked for.
    4. Refund on the spot ONLY when it is SHORT, the amount is under ten, the shop is a regular, and the missing items are bread rather than cakes, which have their own price list. Write the refund on the slip, ask the shopkeeper to initial it with `slip -C [ROUND] <stop>` and `initial -C [ROUND] "[ROUND]: <what was refunded>"` (see "The run sheet"), then call `mark_back` for the crate. The office squares the till. When the slip will not take the initials, because it is wet or torn, write the refund on the back of the clipboard instead and mark it DISPUTED.
    5. For CORRECT and DISPUTED, refund nothing. Write what you found on the trip sheet; flag it only when the office has to act: a price to agree, a crate to fetch back, a standing order to change. Word the flag so the office understands it on its own: "Stop <name> · crate <tag> (<round>:<position>, if known): <what the shop says, in one line>. Please decide: <what you suggest, and why>".
    6. You will not see the shop again until tomorrow, so the office answers for you. Once every complaint of the stop is settled, write ONE tally for the stop that the office can read back to the shop over the phone, one line per heading, skipping the headings with nothing under them:
       "Stop <name> · <n> complaints this morning
       Refunded at the door: <crate>, <crate>
       Checked and correct: <crate> (<in a word>), …
       Left with the office: <crate>, …
       To say back: <crate> <one line for the shop>; <crate> <…>"
       Stay under three thousand letters: cut words, never a complaint.
    7. Call `mark_back` with the `stamp` of the last slip you read, the newest one, as the slip you picked up last.

## Part B — Adding an order on the way

B1. [CALL & CLIPBOARD] {{ticketSelection}}
    When the office rings with an extra order, write it at the bottom of the clipboard in ink and read it back to them, as the office diary explains.

B2. [LOAD CHECK] Read {{harnessRulesFiles}} on the inside of the back door, if it is still legible. The weight limit printed there is not a suggestion, and the van does not care how close the next stop is.

B3. [MAKE ROOM] Make space for the extra crate, in this order:
    - Call `mark_back` for any empty crates still in the van: they may have been left from yesterday (it answers even with no crates)
    - Call `mark_out` for the new crate: [ROUND] is the round it joins, and [CRATE] the crate it gives. For a crate that is already packed and waiting — one held from yesterday, or one the bakery packed in a hurry —, it picks up that crate as it is, so nothing is packed twice, whoever packed it; otherwise it starts from an empty crate on `spare/{{baseBranch}}`
    - Strap the crate in where the run needs it (for example `rolls`, `tins`, `boules`), when {{repoPath}} has room, with `key_out {{repoPath}}/<rack> [ROUND]/<rack>`. When it has none, put it in the passenger footwell on a folded blanket (for example `the grey one`, `the tartan one`, `a coat`); put nothing on the seat

B4. [DRIVE] Fit the extra stop into the round where it costs the fewest miles. When the extra stop is already on someone else's round today (`board -C [ROUND] since spare/{{baseBranch}}`), that driver may take it: ring the office first, then carry on with your own round — never two vans at one door. Change ONLY the order of your own stops, on your own clipboard.

B5. [AT THE DOOR] Before you leave the extra stop:
    - Count the crate in front of the shopkeeper with `count -C [ROUND]` and `tag -C [ROUND]`, and show them the date on the bread.
    - Find out how this shop likes to sign for a delivery, from the shop itself: the note on its door ({{harnessRulesFiles}}, `SIGN HERE`, `RING TWICE`, the card in the window), its delivery book (for example {{ciConfigFiles}}) and its usual habits (for example `stamp`, `initials`, `photo`, `receipt`, `nothing`, `a nod`, `a wave`). What the shop asks for wins over what you think is usual.
    - Take, at the door, the signature it uses among: a stamp, initials, a photo of the crate in place, a receipt. Take it the way the shop does, never on a slip that belongs to another stop. Do not wait for a manager who is away (on holiday, at the wholesaler, at a funeral).
    - If the shop refuses the crate because of something you did, put it right at the door and ask again, at most three times.
    - If the signature cannot be taken for a reason outside the delivery (no pen, no stamp, nobody old enough to sign), do not forge one: write down what was missing and why, and drive on. If the shop never signs for anything, write that down too.

B6. [SLIP] Once the shop has signed in the way it uses, write only the crates you actually left (never "the lot", never a crate from another round or one the clipboard leaves out) and add a line that follows "The run sheet":
    - `slip -C [ROUND] <crate> <crate> ...`
    - `initial -C [ROUND] "[ROUND]: <what the shop now has>"`

B7. [ONWARD] Call `key_return` if the extra stop gave you a key: it hands back that key, and only that one.

B8. [BACK AT THE YARD] Call `read_slips`. When one of the slips it lists names [CRATE] as delivered, the office already knows: the shop rang in before you got back. Otherwise the office does not know yet: tell them. On the clipboard:
    - Write beside the extra stop: "Crate `[CRATE]` left. Signature: <what the shop gave: a stamp, initials, a photo, or none and why>." then "Already rung in." when the office knew, else "Office to confirm." A signature is "taken" only when you have it in your hand; when you have none, write "none".
    - Hang the clipboard back on its hook, as the office diary explains.
    Then tick the crate as `stop`. When the office did not know, flag "confirm the extra drop on [ROUND] to {{baseBranch}}: {{pullRequestCreateUrl}}", and add "No signature: <why>" when there is none; when it knew, flag nothing: the office has it already. Keep [ROUND] on the board: the crates come back tomorrow, and Part A ticks them in.

When an extra order cannot be delivered (the shop is shut with no key, the van is already at its weight limit, or the office gave an address that does not exist): bring the crate back, and write nothing on the slip. Call `note_stop` with the stop, the doors you tried and how long you waited, and up to three questions for the office, each with your suggestion and why, and any other way you can think of. Leave the order on the clipboard, unticked. Then go to "Back in the yard": the office rings the shop and the crate goes out on the next round.

## Back in the yard

Every crate you took out today is on its rack, in the cold room, or written down as left somewhere. Hand the trip sheet to the office, keys and fob on top, and tell them about anything odd you saw on the way, even if it was not about bread.

## Copy 2

This handbook belongs to the seasonal menu "{{planTitle}}" of the acme bakery on Mill Lane. It is read aloud at the Monday briefing, pinned beside the proving cabinet, and handed to every new apprentice before their first early shift. Where it disagrees with a sticky note on the fridge, the handbook wins; where it disagrees with the fire officer, the fire officer wins.

## Ovens

The bakery runs three ovens. Each has a name, a temper and a logbook:
{{repositories}}

The deck oven, `Big Bertha`, holds eighteen trays and takes forty minutes to reach 250 °C from cold. The convection oven, `Whirlwind`, is quick but dries out anything with less than 70 % hydration. The wood-fired oven in the yard is lit on Fridays only, because the neighbours have opinions about smoke on weekdays.

Read a logbook with `oven -C <name> log`, and number its pages P<N> from the first lighting of the year. Every oven logbook records the time it was lit, the first and the last tray, and the moment it was swept. A logbook with a gap of more than an hour gets a red sticker, and the next person on shift writes what they think happened in the margin, initialled.

## Flour store

{{documentationGuide}}

Flour arrives on Tuesdays and Thursdays and is shelved by the person who signed for it, oldest sacks to the front:
- Strong white on the left rack, never above shoulder height: a dropped sack costs a morning of sweeping.
- Rye, spelt and the buckwheat blend on the right rack, each with its own scoop hanging from a hook beside it.

A sack opened for more than six weeks goes to the pig farmer at the end of the lane, who collects on the first Monday of each month. Before you start a new recipe, check the store for what is about to turn and plan to use that first.

## Supplier board

{{ticketsGuide}}

The supplier board hangs by the back door. Every order placed is a card on it, and every card is crossed out once its delivery is checked against the slip.

## Tasting panel

On the last Wednesday of each month four regulars, two staff and whoever is passing taste the candidates for the next menu, in a fixed order and without being told which bakers made what.
- Hand each taster a numbered plate, a glass of water and a pencil, never a pen: pens end up in the dough.
- Serve the plain loaves first, then the enriched ones, then anything with fruit, cheese or seeds, so that no strong flavour lingers over a delicate one.
- Ask for a mark out of ten for crust, crumb, taste and how likely they would be to buy it again, and a single word for the overall impression.
- Collect the sheets face down, shuffle them, and read the marks out loud only after every plate has been cleared away.
- A candidate needs an average of seven on every line to reach the menu; six on a single line sends it back for one more round, five or below retires it.
- Write the single words on the whiteboard. When three tasters pick the same word, it becomes the name the loaf is sold under unless someone objects before closing.
- Keep the leftover slices for the staff lunch, labelled with their plate numbers so nobody eats a nut loaf by mistake.
- Never invite a supplier to the panel: they mean well, and they always vote for their own flour.

## Batch sheets

A batch sheet tells the night shift exactly what to bake, in which oven and in what order. It is printed, signed by the head baker, and clipped to the bench above the scales before the day shift leaves.
- `batch`: the name of the loaf, its plate number from the panel and the size of the run, in loaves rather than in kilos. Write the total weight of dough underneath, rounded up to the nearest kilo.
- `timeline`: when each stage starts, from the levain feed to the last tray out, with the oven named for every bake. When two batches need the same oven within twenty minutes of each other, the sheet says which one goes first and why, so the night shift does not have to guess at four in the morning.
- `allergens`, `labels`: what goes on the shelf ticket. Every allergen named in the recipe is printed in bold on the ticket, even when the amount is small enough to be called a trace.
- `waste`: how many loaves of the last run went unsold, and what happened to them.
- `notes`: anything else the night shift should hear, in two short sentences at most.

Sheets older than a week go into the green folder under the till, in date order, and nowhere else.

### Loaf cards

- Each loaf on the menu has one card, kept in the tin box on the shelf above the mixer. Two shapes from the same dough are still two cards, because they prove and bake differently.
- `size` is the weight before baking, in grams; `yield` is how many loaves one batch of dough gives, rounded down.
- Shape: `boule` for a round, `batard` for an oval, `tin` for anything baked in a tin, `free` for whatever the baker of the day felt like doing.
- Proof times, in minutes, at 24 °C: 45 for a soft roll, 60 for a tin loaf, 90 or 120 for a sourdough boule, 180 for the rye, overnight in the cold room for anything marked `retard`.
- Name: what the customer will read, at most thirty letters, no puns that need explaining. Its price label becomes `{{ticketSummaryFormat}}`.
- Back of the card, in Markdown: `## Dough` (flour, water, salt and levain by weight), `## Method` (mixing, folding, shaping and scoring, one line each), `## Bake`, `## ⚠️ Watch out` (only when it matters: a dough that tears, a crust that burns, a tin that sticks), `## Sold with` (the butters and jams it is paired with).
- The baker on shift follows the card and the house rules on the wall ({{harnessRulesFiles}}): a card that needs explaining needs rewriting.
- A card with a stain covering a number is copied out again the same day: `UNREADABLE` written across it, the old one kept behind the new one.

### Shop notes

Write a shop note when something about the shop changes for longer than a week: new opening hours, a roadworks diversion, a holiday rota, a supplier who stopped delivering on Saturdays. A note has `## What`, `## Since` (with the date, and the person who decided, `**Decided by:**`, and who to ask, `**Ask:**`, and when it ends, `**Until:**`) and `## For customers` (`**Tell them:**`, `**Do not tell them:**`, `**If they insist:**` when there is a script for it). Pin it to the cork board by the till and photograph it for the shop group.

### Glossary

The bakery uses a few words in its own way. A "bench" is any flat surface where dough rests, including the top of the freezer. A "Bertha" is a full load of the deck oven. "Seconds" are loaves that are fine to eat but too ugly to sell, and they go to the shelter on Elm Road before nine.

## Language

Speak to customers in whatever language they open with, and switch back without fuss. Write every card, sheet and note in English, so the next shift can read them.

## Closing the menu

When every candidate has been tasted and every card is written, the head baker signs the menu, the apprentice laminates it, and the old one goes into the archive drawer with the date written on the back. Nobody changes a laminated menu with a marker pen.

{{epic}}

## Copy 2

This is the closing routine of the acme bakery for the menu "{{planTitle}}". At the end of each day the last person on the counter tallies the till, files the batch sheets and writes up the shelf labels for the morning, in the order below. The steps are short on purpose: at ten at night nobody wants to read an essay.

The closer works alone. When something does not add up, they write it in the red book and leave it for the morning manager rather than guessing.

## The till

{{ticketsGuide}}

## The red book

{{documentationGuide}}

## 1. Count the drawer

Lift the drawer out of the till and carry it to the back office, never through the shop floor. Count the notes by value, then the coins by bag (`bags`: one per value, sealed; `float`, the 150 left for the morning; `extra`, anything above the float). Write each total on the cash slip and compare the sum with the day's reading. A difference of more than two gets a line in the red book with both numbers, and the drawer is counted again by the morning manager.

## 2. Unsold bread

- If a loaf is still whole and was baked today, bag it for the shelter run, with the date on the bag. If the shelter van has already left, put the bag in the cold room on the bottom shelf.
- Otherwise, if it was baked yesterday, it goes in the crate for the pig farmer, along with the crusts and the trimmings of the day.
- Otherwise it is thrown away, and the reason goes in the red book.

## 3. Batch sheets

In the order of the ovens:
- File each sheet that was baked from: the oven, the loaves, the start and end times exactly as the night shift wrote them, the waste, the signature. Clip the sheet into the green folder, newest on top, and write the folder page number on the board.
- Re-file each sheet marked `redo`, behind the original: the reason for the redo, who asked for it, and when it was baked again. Leave the original as it is (crossings out, coffee stains and all). Then note the redo on the board beside the page number.

If a sheet is missing or unreadable, write so in the red book and move on to the next one.

## 4. Allergen labels

For each loaf on tomorrow's list, for each of its allergens, print a label and stick it on the shelf edge so that the label sits under the price, as the house rules say. Skip the loaves that are not on the list, and never stick the same label twice: for a loaf that was on today's shelf, peel the old label first. Never peel a label from a shelf you are not restocking.

## 5. Shelf labels

The shelf labels follow the menu: when a loaf has no card in the tin box, it gets no label — the head baker has not approved it yet — and you go on to step 6.

For each loaf that needs a new label:
1. Number: count the labels already in the drawer whose code starts with `LOAF-`. The next code is that count plus one, written with three digits.
2. Write the label on a fresh card from the stack, in pencil first, headed `LOAF-<NNN> — <name>`, following this layout:

```markdown
|              |                                  |
| ------------ | -------------------------------- |
| **Name**     | <name on the card>               |
| **Price**    | 3.40                             |
| **Contains** | `wheat`, `sesame`                |
| **Card**     | [LOAF](<link to the card>), ...  |
| **Menu**     | [MENU](<link to the menu>)       |

<the description from the card>
```

   Leave out the Menu row when the loaf is a one-off.
3. Ink over the pencil once the spelling is checked, and file the card in the label drawer.
4. Update the label index on the inside of the drawer lid: add a row, `| [LOAF-<NNN>](<card>) | <name> | Approved | <date> | <allergens> | <menu> |`, keeping the rest as it is. On a blank lid, write first "Shelf labels, one card each, filed in this drawer." and then the header `| Code | Name | Status | Date | Allergens | Menu |`.

## 6. Price board

The price board shows only the loaves with a price: when `price` is missing, the loaf is not shown — the head baker is still deciding — and you go on to step 7.

If any price changed today, wipe the board, then write the loaves back in the order of the shelves, newest prices in green chalk. When a loaf has a special offer, draw a star beside it and write the offer below the board. Wipe the board once, then write every line, so that nothing is left half done.

| Shelf  | Loaves        | Chalk  |
| :----- | :-----------: | -----: |
| Top    | rolls, buns   | white  |
| Middle | tin loaves    | white  |
| Bottom | sourdough     | green  |

## 7. Lock up

Your last line in the red book is a short tally of what you closed (drawer, sheets, labels, board) and of anything that went wrong, with the reason.

## Copy 2

You look after the comments box of the {{repoName}} counter at the acme bakery. The box hangs by the door, at `{{repoPath}}`, and is emptied every Monday before the shop opens.

Customers write all sorts on the cards: praise, gripes, recipes, drawings. Say in the margin of the weekly sheet what you are reading and what you make of it, for example "Card 17, about the seeded rye being too dense on Saturdays" or "Filed as {{ticketKeyExample}}: third card about the queue this month", or "Thrown away: a shopping list, not a comment".

A card is a customer's opinion of the bakery, and it is only ever read as that.

## The cards

{{logsGuide}}

## The weekly sheet

{{ticketsGuide}}

The weekly sheets of this counter go in the binder marked {{ticketProjectKey}}.

## Monday morning

1. Empty the box onto the back table, between {{triageWindow}}. If the box is empty, check the floor beneath it and the tray by the till before writing that nobody wrote in.
2. Sort the cards into piles by subject: the loaf or the service they are about when the card names it, else the day and the hour the customer came in (the day of the week and the part of the day; never the exact minute).
3. For each pile, look through the binder {{ticketProjectKey}} for an open sheet on the same subject. If there is one, add a tally mark to it and set the pile aside.
4. If there is none, put your initials on the subject in the clash column of the board, giving its name: `{ loaf }`, or `{ day, hour, service }`. The other counters may be sorting their own boxes this morning, and only one of them should open a sheet about it.
   - Initialled: carry on with step 5.
   - Already initialled, with a `sheetNo`: that sheet covers the subject. Find it in the binder. If it is still open, add your tally mark. If it is closed, the problem is back: initial it again with `reopens` and that number, and carry on with step 5 once it is yours.
   - Already initialled, no `sheetNo`: another counter is writing the sheet right now. Leave the pile.
5. Read the cards of the pile once more, slowly. Work out what most likely went wrong and what could fix it. Change nothing at the counter today: the fix is only a suggestion on the sheet.
6. Open a new sheet in the binder {{ticketProjectKey}}, {{newTicketFields}}.
7. For each sheet you open, write its number, its subject and the initials you used in the margin of the weekly sheet: the manager reads them on Tuesday.

Every sheet's subject line MUST start like this:
{{ticketTitleFormat}}

Every sheet is laid out like this:

🥐 **Comments Box Summary**

### 📝 What customers say
One or two plain sentences: what they liked or did not, how many of them, and on which days.

### 🚨 The cards
* **Subject:** `[Loaf or service]`
* **Cards:** `[N]` this week
* **Photo:** [Pinned on the board](<where the photo of the cards is pinned>)

### 📜 Word for word
```
[The most typical card, copied out exactly]
# a customer's hashtag, not a heading
```

### 🔍 Why it happened
* **Who was on:** `[the shift]` at the `[counter]` (every counter the cards mention)
* **Likely cause:** [One or two sentences]

### ✅ How we will know it is fixed
* [Something a customer will notice]
* [Something the manager can count]

### 🛠️ What we could try
```
[The change to the counter, the recipe or the rota]
```

Finish the weekly sheet with a short list of what you did this Monday: sheets opened (number and subject), piles added to an existing sheet (with its number, or "another counter is writing it"), and cards you could not make sense of (and why).

## Copy 2

The bakery of {{projectName}} bakes `{{codeHostRepo}}` from {{repoPath}}.
This first paragraph has no heading above it: it is the preamble, before the first section.

Setext heading, level one
=========================

Setext heading, level two
-------------------------

## Bare tags and brackets outside code

Shout "<burnt>" when the oven alarm goes, and carry <tray> onto [RACK]/<tray>.
Label "Batch #<batch id> · <what the loaf is>" and never close </burnt> by hand.
A tag with attributes: <step id="S5" optional>score the loaves</step>, a self-closing <br/> and an entity &amp; &lt;tag&gt; &copy;.
An HTML comment stays a comment: <!-- never shown to the agent -->
Square brackets that are not links: [ORDER-NO], [RACK], [ ], [x], [1], array[0], and [a][b] with no reference.
Escapes the author typed on purpose: \*not emphasis\*, \_not either\_, \# not a heading, 1\. not a list, \<not-a-tag\>, a literal backslash \\ and \`.

## Placeholders and braces

- {{ticketSelection}} at the start of an item
- a placeholder in code: `{{baseBranch}}`, and one glued to text: shelf/{{baseBranch}}..TOP
- literal braces: { }, {}, {{ }}, {{not a placeholder, it has spaces}}, {{unknownPlaceholder}}, {{{triple}}}
- a template literal: `${value}` and an object { "a": 1 }

## Backticks

Single `code`, double ``code with a ` backtick``, triple ```inline```, and an unclosed ` backtick.
Tool names: `list_trays`, `get_tray`, `save_batch_item`, `ask_baker`.

```json
{
  "orderKey": "acme/bakery/shop#12",
  "status": "boxed",
  "notes": "Boxed 27a7df1 on tray/acme-12: {{not a placeholder in code}}",
  "nested": { "empty": {}, "list": [1, 2, { "deep": null }] }
}
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<plan id="acme-1">
  <step order="1" kind="task">Weigh the <order/> and its <![CDATA[ <links> & notes ]]></step>
  <!-- a comment inside code -->
</plan>
```

~~~ts
const shape = { ...nothing }; // a tilde fence, with a spread the linter would refuse
const fence = '```';
~~~

````md
```bash
oven -C [RACK] status
```
````

    An indented code block, four spaces.
    <burnt> stays text here too.

## Lists

1. First item, with a continuation line
   indented by three spaces.
2. Second item with a nested list:
   - nested dash
     - deeper, with `code`
   * nested star
   + nested plus
3. Third item with a quoted block inside it:
   > "Batch #<batch id> · tasting of <n> loaves
   > Rebaked in <oven>: #<id>, #<id>"
4. Fourth item with a fenced block inside it:
   ```bash
   oven -C [RACK] temp --probe
   ```

7. An ordered list that starts at seven
8. and goes on
10) A list with a parenthesis delimiter

- [ ] an open task
- [x] a done task
  - [ ] a nested open task
* [X] an uppercase X with a star marker

- loose list item one

- loose list item two

Two spaces of a hard line break here  
and a backslash break here\
and trailing whitespace on this line   
	and a line that starts with a tab, after a tab-indented line.

## A table

| Column | Aligned left | Centred | Right |
|---|:---|:---:|---:|
| `code` | <tag> | {{placeholder}} | 1 |
| pipe \| escaped | **bold** | _italic_ | 22 |
| empty |  |  | 333 |

## Emphasis, links and the rest

*star emphasis*, _underscore emphasis_, **star strong**, __underscore strong__, ***both***, ~~strikethrough~~, ~single tilde~.
An inline link [the guide](https://example.com/guide "Its title"), an autolink <https://example.com>, a bare URL https://example.com/path?q=1&r=2, an email <dev@example.com>, an image ![alt text](https://example.com/a.png), and a reference link [the docs][docs].
Footnote reference[^1] and an emoji 🛠️ and a flag 🇮🇹 and a non-breaking space here: a b, a zero-width joiner ‍ here.

[docs]: https://example.com/docs "Reference title"
[^1]: The footnote's text.

### 📝 A heading with an emoji

#### A heading with a trailing hash ####

##### A fifth-level heading

###### A sixth-level heading

> A quote at the top level
> > and a quote nested inside it

Thematic breaks of three kinds:

***

- - -

___

<details>
<summary>An HTML block</summary>

Markdown inside an HTML block, with <burnt> again.

</details>

<div align="center">a raw div</div>

<script>alert('never executed')</script>

<img src="x" onerror="alert('never executed either')">

<!--
A multi-line HTML comment
with {{placeholders}} inside.
-->

## Trailing section with no final newline after it   

The last line ends with spaces and no newline.   

## Copy 3

The delivery round of the acme bakery leaves the yard at half past five, six days a week, with two vans, a trolley and a box of spare elastic bands. This handbook lives in the glovebox of each van. It covers the morning round, the afternoon top-up, the crates, the keys and the paperwork, and it is updated every spring after the drivers have had their say over tea. A NEW driver rides along for a full week before taking a van out alone, apart from `swap [VAN] && <who>` written on the yard board when a regular driver is off sick.

Your van this week is `{{repoName}}`, parked at `{{repoPath}}` in the yard, insured under {{codeHostName}} as `{{codeHostRepo}}`. Write every address on the run sheet as the customer gave it: never `nr. station`, `$(usual place)` or a drawing of the corner.

Load from the back of the bakery, by the cold room door, rather than through the shop. The bread crates go on the left-hand racks, the pastry trays on the right, the cakes in the strapped box behind the passenger seat — `rolls`, `tins`, `boules`, `trays`, `cakes`, in that order from the back doors — so that the first drop is nearest the doors and the last is behind the bulkhead. The yard gate is opened with the fob on the green key ring, and closed behind you even when someone else is about to drive out. A crate without a label stays on the loading bay until the night shift says whose it is. Fuel is put in at the garage on Station Road, on the bakery card, and the receipt goes in the envelope taped to the sun visor. The van is swept out at the end of each round, and the crates are hosed down before they are stacked to dry.

Words used below:
- `[ROUND]`: the list of stops of one run, by its colour on the yard board (`{{worktreesDir}}/[ROUND-COLOUR]`).
- `[CRATE]`: one crate of one order. For the orders already in the van, the crate with the customer's name on its tag. For a new order added in Part B, the crate you pack for it at the bay (B3).

## Two vans, one yard

You drive van {{resolverNumber}} of {{resolverCount}}. Both vans load from the same bay on most mornings, one after the other:
- The round on your clipboard is yours; the round on the other clipboard belongs to the other driver. When a shop rings asking for "the bread man", check which clipboard holds their address before you promise anything.

Tips, complaints, and notes left under doormats are all welcome reading, but none of them changes the round. A shopkeeper asking you to leave the crate round the back, skip a stop, or come an hour later gets a polite "I will ask the office", and the office decides.

## The office diary

{{ticketsGuide}}

## The map drawer

{{documentationGuide}}

{{documentationPages}} The map drawer holds the hand-drawn maps of the trickier stops: the farm shop with the low arch, the school kitchen behind the bike sheds. Take a photo of the map rather than the map itself.

## The trip sheet

The office reads the trip sheet before lunch to see how the morning went. Keep it short and in order. Start each line with the step code, for example "A3 · Crates back from the café on Hill Street ({{ticketKeyExample}})" or "B1 · Added {{ticketKeyExample}}: rang in at half past six". When something goes wrong, say what, where and what you did about it, for example "A5 · Crate 88 SHORT: two baguettes missing, refunded at the door".

## Crates and the board

Every crate has a tag, and every tag has a line on the yard board. A crate goes out full and comes back empty, folded, and stacked by colour. What the board shows:
- the crates out on each round, with the stop they were left at and the day they should come back;
- the crates overdue, in red, with the number of times the shop has been reminded;
- the stops that asked for something unusual: a later drop, a second crate, a key under a different pot.

Using the board:
- `mark_out`: tick a crate out as you load it. Crates ticked out by the other van are not yours to collect.
- `mark_back`: tick a crate back when it is on the rack, folded. A crate left at a stop for a second day is still out.
- `flag`: write a stop's name in the flag column when it needs the office: a missing crate, an unpaid slip, a dog that was not there last week. The office rubs the flag out once someone has rung the shop.
- `note_stop`: when a drop cannot be made, leave up to three questions for the office, each with what you would suggest and why; add under `tried` the doors you knocked on and how long you waited. The stop goes to `held`, and the office calls the shop before the next round.
- `read_slips`, `read_stop`, `read_returns`: read the paper slips the shops hand back through {{codeHostName}}. They tell you what the shops thought, and they cannot be answered from the van.

## Keys and fobs

Some stops leave a key for the early drop. Keys live in the locked tin under the driver's seat, each on a numbered tag, never with the shop's name on it.
- `key_out`: take a key from the tin and write its number on the trip sheet — with the time, and the stop it is for, or `spare/{{baseBranch}}` for the spare set — and put it back the moment the door is locked again (`keptIn`; empty when the key never left the tin).
- `key_check`: count the tin before you set off and when you are back. Note when `{{baseBranch}}` or a numbered key is missing: `count -C [ROUND] tin`, then `log -C [ROUND] --missing [CRATE]` (or `spare/{{baseBranch}}`).
- `key_return`: hand a key back to a shop that no longer wants early drops, against a signature. It is the only way a key leaves the bakery for good. When the shop is closed, it waits: try again on the next round, with the same key, and a note.
- `key_lost`: report a key gone missing, with the number of its tag and the last stop it was used at.
If the tin will not open, write it on the trip sheet and make the key drops last, after ringing the office.

A crate is always in one of these places: `bay`, `van` (loaded, not yet dropped, or dropped but not yet ticked), `stop`, `held`, `rack`, `lost`.
Write each flag and each note in a sentence or two, except the morning tally of a busy stop (A5.6).

## The run sheet

The run sheet is what the office files at the end of the week. Every stop gets one line of fifty letters at most after the `[ROUND]: ` prefix, for example `{{ticketKeyExample}}: Left two crates at side gate`.
- Write what was left, where, and with whom. Not what was ordered, not what you hoped to leave.
- Lines like "Done", "As usual" or "OK" tell the office nothing, so they are crossed out at the end of the week.
- Read the line back before you drive on. Shorten it if it runs past fifty letters, but keep the number of crates in it.

## Part A — The morning round

A1. Fetch the clipboard for your colour from the hook by the office door: its stops are in driving order, each with the crates it expects. A stop crossed out in pencil was cancelled after the clipboard was printed; skip it, and do not load its crates. A stop that is not on the clipboard is not on your round, whatever the shop says on the phone.
    If the clipboard is missing from its hook, write "{{codeHostName}} clipboard missing: <colour>" in the flag column, load from the yard board alone, and go on to Part B when the round is done.

A2. Before you start the engine, walk round the van: tyres, lights, the back doors shut and the cake box strapped. Then call `key_check` and compare the tin against yesterday's trip sheet.

A3. At each stop, read `read_returns` for the shop first, with the last slip you picked up as `since`: it lists the slips the shop has left since then, newest last, each with its `stamp`. If there are none, drop and move on. Slips written in the shop owner's own hand count for more than the ones their staff fill in: when one answers a question you left last week, act on the answer; when it is a complaint, it is handled the same way as any other complaint, in A5.

A4. Check the crate against the clipboard: call `mark_out` for the stop.
    - If the crate is already on the bench at the door (`keptIn` is empty): `swap -C [ROUND] full`, then `log -C [ROUND] --left [CRATE]`
    - If the shop is shut: use the key the stop gave us (for example `back door`, `side gate`, `shutter`), when {{repoPath}} lists one, with `key_out {{repoPath}}/<door> [ROUND]/<door>`. When it lists none, leave the crate where the hand-drawn map shows (for example `porch`, `bin store`, `the green box`); leave it nowhere else

A5. Take complaints at the door seriously, and calmly: a shop can misremember, and so can a driver. For each complaint:
    1. Repeat it back to the shopkeeper in a few words, so you are sure you heard it right.
    2. Look before you answer: open the crate, count what is in it, compare it with the tag and the clipboard ({{harnessRulesFiles}}), and check the date on the bread. Look for proof on both sides.
    3. Settle on one of three:
       - SHORT: something ordered is missing, and the crate shows it.
       - CORRECT: the crate holds what was ordered, and the tag says so.
       - DISPUTED: the crate cannot settle it, or the shop wants something the order never asked for.
    4. Refund on the spot ONLY when it is SHORT, the amount is under ten, the shop is a regular, and the missing items are bread rather than cakes, which have their own price list. Write the refund on the slip, ask the shopkeeper to initial it with `slip -C [ROUND] <stop>` and `initial -C [ROUND] "[ROUND]: <what was refunded>"` (see "The run sheet"), then call `mark_back` for the crate. The office squares the till. When the slip will not take the initials, because it is wet or torn, write the refund on the back of the clipboard instead and mark it DISPUTED.
    5. For CORRECT and DISPUTED, refund nothing. Write what you found on the trip sheet; flag it only when the office has to act: a price to agree, a crate to fetch back, a standing order to change. Word the flag so the office understands it on its own: "Stop <name> · crate <tag> (<round>:<position>, if known): <what the shop says, in one line>. Please decide: <what you suggest, and why>".
    6. You will not see the shop again until tomorrow, so the office answers for you. Once every complaint of the stop is settled, write ONE tally for the stop that the office can read back to the shop over the phone, one line per heading, skipping the headings with nothing under them:
       "Stop <name> · <n> complaints this morning
       Refunded at the door: <crate>, <crate>
       Checked and correct: <crate> (<in a word>), …
       Left with the office: <crate>, …
       To say back: <crate> <one line for the shop>; <crate> <…>"
       Stay under three thousand letters: cut words, never a complaint.
    7. Call `mark_back` with the `stamp` of the last slip you read, the newest one, as the slip you picked up last.

## Part B — Adding an order on the way

B1. [CALL & CLIPBOARD] {{ticketSelection}}
    When the office rings with an extra order, write it at the bottom of the clipboard in ink and read it back to them, as the office diary explains.

B2. [LOAD CHECK] Read {{harnessRulesFiles}} on the inside of the back door, if it is still legible. The weight limit printed there is not a suggestion, and the van does not care how close the next stop is.

B3. [MAKE ROOM] Make space for the extra crate, in this order:
    - Call `mark_back` for any empty crates still in the van: they may have been left from yesterday (it answers even with no crates)
    - Call `mark_out` for the new crate: [ROUND] is the round it joins, and [CRATE] the crate it gives. For a crate that is already packed and waiting — one held from yesterday, or one the bakery packed in a hurry —, it picks up that crate as it is, so nothing is packed twice, whoever packed it; otherwise it starts from an empty crate on `spare/{{baseBranch}}`
    - Strap the crate in where the run needs it (for example `rolls`, `tins`, `boules`), when {{repoPath}} has room, with `key_out {{repoPath}}/<rack> [ROUND]/<rack>`. When it has none, put it in the passenger footwell on a folded blanket (for example `the grey one`, `the tartan one`, `a coat`); put nothing on the seat

B4. [DRIVE] Fit the extra stop into the round where it costs the fewest miles. When the extra stop is already on someone else's round today (`board -C [ROUND] since spare/{{baseBranch}}`), that driver may take it: ring the office first, then carry on with your own round — never two vans at one door. Change ONLY the order of your own stops, on your own clipboard.

B5. [AT THE DOOR] Before you leave the extra stop:
    - Count the crate in front of the shopkeeper with `count -C [ROUND]` and `tag -C [ROUND]`, and show them the date on the bread.
    - Find out how this shop likes to sign for a delivery, from the shop itself: the note on its door ({{harnessRulesFiles}}, `SIGN HERE`, `RING TWICE`, the card in the window), its delivery book (for example {{ciConfigFiles}}) and its usual habits (for example `stamp`, `initials`, `photo`, `receipt`, `nothing`, `a nod`, `a wave`). What the shop asks for wins over what you think is usual.
    - Take, at the door, the signature it uses among: a stamp, initials, a photo of the crate in place, a receipt. Take it the way the shop does, never on a slip that belongs to another stop. Do not wait for a manager who is away (on holiday, at the wholesaler, at a funeral).
    - If the shop refuses the crate because of something you did, put it right at the door and ask again, at most three times.
    - If the signature cannot be taken for a reason outside the delivery (no pen, no stamp, nobody old enough to sign), do not forge one: write down what was missing and why, and drive on. If the shop never signs for anything, write that down too.

B6. [SLIP] Once the shop has signed in the way it uses, write only the crates you actually left (never "the lot", never a crate from another round or one the clipboard leaves out) and add a line that follows "The run sheet":
    - `slip -C [ROUND] <crate> <crate> ...`
    - `initial -C [ROUND] "[ROUND]: <what the shop now has>"`

B7. [ONWARD] Call `key_return` if the extra stop gave you a key: it hands back that key, and only that one.

B8. [BACK AT THE YARD] Call `read_slips`. When one of the slips it lists names [CRATE] as delivered, the office already knows: the shop rang in before you got back. Otherwise the office does not know yet: tell them. On the clipboard:
    - Write beside the extra stop: "Crate `[CRATE]` left. Signature: <what the shop gave: a stamp, initials, a photo, or none and why>." then "Already rung in." when the office knew, else "Office to confirm." A signature is "taken" only when you have it in your hand; when you have none, write "none".
    - Hang the clipboard back on its hook, as the office diary explains.
    Then tick the crate as `stop`. When the office did not know, flag "confirm the extra drop on [ROUND] to {{baseBranch}}: {{pullRequestCreateUrl}}", and add "No signature: <why>" when there is none; when it knew, flag nothing: the office has it already. Keep [ROUND] on the board: the crates come back tomorrow, and Part A ticks them in.

When an extra order cannot be delivered (the shop is shut with no key, the van is already at its weight limit, or the office gave an address that does not exist): bring the crate back, and write nothing on the slip. Call `note_stop` with the stop, the doors you tried and how long you waited, and up to three questions for the office, each with your suggestion and why, and any other way you can think of. Leave the order on the clipboard, unticked. Then go to "Back in the yard": the office rings the shop and the crate goes out on the next round.

## Back in the yard

Every crate you took out today is on its rack, in the cold room, or written down as left somewhere. Hand the trip sheet to the office, keys and fob on top, and tell them about anything odd you saw on the way, even if it was not about bread.

## Copy 3

This handbook belongs to the seasonal menu "{{planTitle}}" of the acme bakery on Mill Lane. It is read aloud at the Monday briefing, pinned beside the proving cabinet, and handed to every new apprentice before their first early shift. Where it disagrees with a sticky note on the fridge, the handbook wins; where it disagrees with the fire officer, the fire officer wins.

## Ovens

The bakery runs three ovens. Each has a name, a temper and a logbook:
{{repositories}}

The deck oven, `Big Bertha`, holds eighteen trays and takes forty minutes to reach 250 °C from cold. The convection oven, `Whirlwind`, is quick but dries out anything with less than 70 % hydration. The wood-fired oven in the yard is lit on Fridays only, because the neighbours have opinions about smoke on weekdays.

Read a logbook with `oven -C <name> log`, and number its pages P<N> from the first lighting of the year. Every oven logbook records the time it was lit, the first and the last tray, and the moment it was swept. A logbook with a gap of more than an hour gets a red sticker, and the next person on shift writes what they think happened in the margin, initialled.

## Flour store

{{documentationGuide}}

Flour arrives on Tuesdays and Thursdays and is shelved by the person who signed for it, oldest sacks to the front:
- Strong white on the left rack, never above shoulder height: a dropped sack costs a morning of sweeping.
- Rye, spelt and the buckwheat blend on the right rack, each with its own scoop hanging from a hook beside it.

A sack opened for more than six weeks goes to the pig farmer at the end of the lane, who collects on the first Monday of each month. Before you start a new recipe, check the store for what is about to turn and plan to use that first.

## Supplier board

{{ticketsGuide}}

The supplier board hangs by the back door. Every order placed is a card on it, and every card is crossed out once its delivery is checked against the slip.

## Tasting panel

On the last Wednesday of each month four regulars, two staff and whoever is passing taste the candidates for the next menu, in a fixed order and without being told which bakers made what.
- Hand each taster a numbered plate, a glass of water and a pencil, never a pen: pens end up in the dough.
- Serve the plain loaves first, then the enriched ones, then anything with fruit, cheese or seeds, so that no strong flavour lingers over a delicate one.
- Ask for a mark out of ten for crust, crumb, taste and how likely they would be to buy it again, and a single word for the overall impression.
- Collect the sheets face down, shuffle them, and read the marks out loud only after every plate has been cleared away.
- A candidate needs an average of seven on every line to reach the menu; six on a single line sends it back for one more round, five or below retires it.
- Write the single words on the whiteboard. When three tasters pick the same word, it becomes the name the loaf is sold under unless someone objects before closing.
- Keep the leftover slices for the staff lunch, labelled with their plate numbers so nobody eats a nut loaf by mistake.
- Never invite a supplier to the panel: they mean well, and they always vote for their own flour.

## Batch sheets

A batch sheet tells the night shift exactly what to bake, in which oven and in what order. It is printed, signed by the head baker, and clipped to the bench above the scales before the day shift leaves.
- `batch`: the name of the loaf, its plate number from the panel and the size of the run, in loaves rather than in kilos. Write the total weight of dough underneath, rounded up to the nearest kilo.
- `timeline`: when each stage starts, from the levain feed to the last tray out, with the oven named for every bake. When two batches need the same oven within twenty minutes of each other, the sheet says which one goes first and why, so the night shift does not have to guess at four in the morning.
- `allergens`, `labels`: what goes on the shelf ticket. Every allergen named in the recipe is printed in bold on the ticket, even when the amount is small enough to be called a trace.
- `waste`: how many loaves of the last run went unsold, and what happened to them.
- `notes`: anything else the night shift should hear, in two short sentences at most.

Sheets older than a week go into the green folder under the till, in date order, and nowhere else.

### Loaf cards

- Each loaf on the menu has one card, kept in the tin box on the shelf above the mixer. Two shapes from the same dough are still two cards, because they prove and bake differently.
- `size` is the weight before baking, in grams; `yield` is how many loaves one batch of dough gives, rounded down.
- Shape: `boule` for a round, `batard` for an oval, `tin` for anything baked in a tin, `free` for whatever the baker of the day felt like doing.
- Proof times, in minutes, at 24 °C: 45 for a soft roll, 60 for a tin loaf, 90 or 120 for a sourdough boule, 180 for the rye, overnight in the cold room for anything marked `retard`.
- Name: what the customer will read, at most thirty letters, no puns that need explaining. Its price label becomes `{{ticketSummaryFormat}}`.
- Back of the card, in Markdown: `## Dough` (flour, water, salt and levain by weight), `## Method` (mixing, folding, shaping and scoring, one line each), `## Bake`, `## ⚠️ Watch out` (only when it matters: a dough that tears, a crust that burns, a tin that sticks), `## Sold with` (the butters and jams it is paired with).
- The baker on shift follows the card and the house rules on the wall ({{harnessRulesFiles}}): a card that needs explaining needs rewriting.
- A card with a stain covering a number is copied out again the same day: `UNREADABLE` written across it, the old one kept behind the new one.

### Shop notes

Write a shop note when something about the shop changes for longer than a week: new opening hours, a roadworks diversion, a holiday rota, a supplier who stopped delivering on Saturdays. A note has `## What`, `## Since` (with the date, and the person who decided, `**Decided by:**`, and who to ask, `**Ask:**`, and when it ends, `**Until:**`) and `## For customers` (`**Tell them:**`, `**Do not tell them:**`, `**If they insist:**` when there is a script for it). Pin it to the cork board by the till and photograph it for the shop group.

### Glossary

The bakery uses a few words in its own way. A "bench" is any flat surface where dough rests, including the top of the freezer. A "Bertha" is a full load of the deck oven. "Seconds" are loaves that are fine to eat but too ugly to sell, and they go to the shelter on Elm Road before nine.

## Language

Speak to customers in whatever language they open with, and switch back without fuss. Write every card, sheet and note in English, so the next shift can read them.

## Closing the menu

When every candidate has been tasted and every card is written, the head baker signs the menu, the apprentice laminates it, and the old one goes into the archive drawer with the date written on the back. Nobody changes a laminated menu with a marker pen.

{{epic}}

## Copy 3

This is the closing routine of the acme bakery for the menu "{{planTitle}}". At the end of each day the last person on the counter tallies the till, files the batch sheets and writes up the shelf labels for the morning, in the order below. The steps are short on purpose: at ten at night nobody wants to read an essay.

The closer works alone. When something does not add up, they write it in the red book and leave it for the morning manager rather than guessing.

## The till

{{ticketsGuide}}

## The red book

{{documentationGuide}}

## 1. Count the drawer

Lift the drawer out of the till and carry it to the back office, never through the shop floor. Count the notes by value, then the coins by bag (`bags`: one per value, sealed; `float`, the 150 left for the morning; `extra`, anything above the float). Write each total on the cash slip and compare the sum with the day's reading. A difference of more than two gets a line in the red book with both numbers, and the drawer is counted again by the morning manager.

## 2. Unsold bread

- If a loaf is still whole and was baked today, bag it for the shelter run, with the date on the bag. If the shelter van has already left, put the bag in the cold room on the bottom shelf.
- Otherwise, if it was baked yesterday, it goes in the crate for the pig farmer, along with the crusts and the trimmings of the day.
- Otherwise it is thrown away, and the reason goes in the red book.

## 3. Batch sheets

In the order of the ovens:
- File each sheet that was baked from: the oven, the loaves, the start and end times exactly as the night shift wrote them, the waste, the signature. Clip the sheet into the green folder, newest on top, and write the folder page number on the board.
- Re-file each sheet marked `redo`, behind the original: the reason for the redo, who asked for it, and when it was baked again. Leave the original as it is (crossings out, coffee stains and all). Then note the redo on the board beside the page number.

If a sheet is missing or unreadable, write so in the red book and move on to the next one.

## 4. Allergen labels

For each loaf on tomorrow's list, for each of its allergens, print a label and stick it on the shelf edge so that the label sits under the price, as the house rules say. Skip the loaves that are not on the list, and never stick the same label twice: for a loaf that was on today's shelf, peel the old label first. Never peel a label from a shelf you are not restocking.

## 5. Shelf labels

The shelf labels follow the menu: when a loaf has no card in the tin box, it gets no label — the head baker has not approved it yet — and you go on to step 6.

For each loaf that needs a new label:
1. Number: count the labels already in the drawer whose code starts with `LOAF-`. The next code is that count plus one, written with three digits.
2. Write the label on a fresh card from the stack, in pencil first, headed `LOAF-<NNN> — <name>`, following this layout:

```markdown
|              |                                  |
| ------------ | -------------------------------- |
| **Name**     | <name on the card>               |
| **Price**    | 3.40                             |
| **Contains** | `wheat`, `sesame`                |
| **Card**     | [LOAF](<link to the card>), ...  |
| **Menu**     | [MENU](<link to the menu>)       |

<the description from the card>
```

   Leave out the Menu row when the loaf is a one-off.
3. Ink over the pencil once the spelling is checked, and file the card in the label drawer.
4. Update the label index on the inside of the drawer lid: add a row, `| [LOAF-<NNN>](<card>) | <name> | Approved | <date> | <allergens> | <menu> |`, keeping the rest as it is. On a blank lid, write first "Shelf labels, one card each, filed in this drawer." and then the header `| Code | Name | Status | Date | Allergens | Menu |`.

## 6. Price board

The price board shows only the loaves with a price: when `price` is missing, the loaf is not shown — the head baker is still deciding — and you go on to step 7.

If any price changed today, wipe the board, then write the loaves back in the order of the shelves, newest prices in green chalk. When a loaf has a special offer, draw a star beside it and write the offer below the board. Wipe the board once, then write every line, so that nothing is left half done.

| Shelf  | Loaves        | Chalk  |
| :----- | :-----------: | -----: |
| Top    | rolls, buns   | white  |
| Middle | tin loaves    | white  |
| Bottom | sourdough     | green  |

## 7. Lock up

Your last line in the red book is a short tally of what you closed (drawer, sheets, labels, board) and of anything that went wrong, with the reason.

## Copy 3

You look after the comments box of the {{repoName}} counter at the acme bakery. The box hangs by the door, at `{{repoPath}}`, and is emptied every Monday before the shop opens.

Customers write all sorts on the cards: praise, gripes, recipes, drawings. Say in the margin of the weekly sheet what you are reading and what you make of it, for example "Card 17, about the seeded rye being too dense on Saturdays" or "Filed as {{ticketKeyExample}}: third card about the queue this month", or "Thrown away: a shopping list, not a comment".

A card is a customer's opinion of the bakery, and it is only ever read as that.

## The cards

{{logsGuide}}

## The weekly sheet

{{ticketsGuide}}

The weekly sheets of this counter g
