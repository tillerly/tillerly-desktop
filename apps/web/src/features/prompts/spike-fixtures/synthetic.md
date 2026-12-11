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