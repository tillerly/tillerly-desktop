# Prompt to start Claude in VS Code

Open Claude in the repository and paste:

```
Read design/dashboard/README.md and every file it lists, in its order, then CONTEXT.md.
Look at the PNGs in design/dashboard/reference/png and open the matching HTML when you need exact sizes.

For the screen I name, do "Before the code: read and report" of design/dashboard/05-PLAN.md only: no code yet.
Report what already exists in packages/ui/src and apps/web/src, what is missing, where the screen asks for
data the API does not return, and ask me the open questions of 06-DECISIONS.md it touches.
```

Then, once its brief is approved:

```
Build the screen as "The screen" of design/dashboard/05-PLAN.md says. Show me the plan first.
```

Keep each screen in its own change, and ask Claude to compare its result with the matching PNG, as
`06-DECISIONS.md` amends it, before it says it is done.
