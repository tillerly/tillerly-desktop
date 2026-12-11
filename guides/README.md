# How Tillerly works

These guides explain what happens under the hood, one flow at a time, for the people who decide
the product: the user who owns it, a lead weighing what to build next, a team deciding whether
to adopt it. They assume you know what a ticket, a pull request and a build are. They do not assume
you read the code.

Each guide follows one path through the tool, from where it starts to where it ends, and says why
it works that way: the choice that was made, its reason, and what was rejected. Each one also says
what is built today and what is only planned, because the tool is on its way from one person's
machine to the teams of an organization.

## Read them in this order

| Guide | It answers |
| --- | --- |
| [The big picture](the-big-picture.md) | What are the parts, and who talks to whom? |
| [The agents](the-agents.md) | What do the four agents do, and what may each of them do? |
| [A ticket, from Start to merge](a-ticket-from-start-to-merge.md) | What happens to a ticket put in the Builder, up to its merge, and around its pull request? |
| [Planning](planning.md) | How is a change designed with the planner, published, and implemented? |
| [One session, under the hood](a-session-under-the-hood.md) | What happens between "queued" and "finished"? |
| [The Runner](the-runner.md) | What runs on each member's machine, and where does the code come from? |
| [People and teams](people-and-teams.md) | Who owns what in an organization, and what happens when work changes hands? |
| [Safety and secrets](safety-and-secrets.md) | What is protected, from whom, and how? |
| [Where things live](where-things-live.md) | What data is kept where, and which place is the source of truth? |

## How they relate to the other documents

| You want to know | Read |
| --- | --- |
| How to install and use the tool | [`README.md`](../README.md) |
| How it works, flow by flow | these guides |
| What a word means, and every decision | [`CONTEXT.md`](../CONTEXT.md) |
| What each part of the code does, in detail | [`documents/`](../documents/README.md), one node per feature |
| What is being built next | the plans, in `documents/plans/` |

The guides use the words of `CONTEXT.md`, with its meanings, and cite its decisions by their
number, such as (D83). A decision's number leads to its row in `CONTEXT.md`, where its reason and
the alternatives it rejected are written down.

## How they stay true

A guide tells a story and links to the details; it does not copy them. The tables, the names and
the numbers that change with the code live in `documents/`, which is checked against the code on
every change. The guides are checked too, more lightly: `npm run docs` refuses a broken link, a
link to a heading that no longer exists, and a guide this page does not list. A change that alters
a flow updates its guide in the same change.
