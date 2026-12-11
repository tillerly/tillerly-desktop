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
