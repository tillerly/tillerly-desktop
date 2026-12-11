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
