// The Default prompt, CONTEXT.md's term: the list's line, Runs now and the pane's title say it.
const DEFAULT_PROMPT = 'Default prompt';

// A row's menu, named by its row: a Custom prompt's, a block's, a version's.
const MORE_ACTIONS = 'More actions for {{name}}';

// The words of Prompts — the Prompt Library, as its
// approved brief writes them (design/dashboard/07-PROMPTS.md): for each agent, which prompt its
// sessions run, the member's Custom prompts and their versions, and its Default prompt. "Default
// prompt", "Core instructions", "Default instructions", "Custom prompt", "Draft", "Version" and
// "Active version" are CONTEXT.md's terms. The four kinds of agent (CONTEXT.md, Actor) are "agents" on
// screen, as on Policies: "actor" is the code's word.
export const prompts = {
  page: {
    title: 'Prompts',
    // The detail pane, for a screen reader.
    detail: 'Prompt',
    details: 'Details',
  },
  // All four agents, in the API's order.
  actors: {
    triage: 'Triage',
    resolver: 'Resolver',
    planner: 'Planner',
    publisher: 'Publisher',
  },
  // The sidebar's list: each agent, and under it what its sessions run.
  list: {
    title: 'Agents',
    runsDefault: DEFAULT_PROMPT,
    runsVersion: '{{name}} · v{{number}}',
  },
  header: {
    count_one: '{{count}} Custom prompt',
    count_other: '{{count}} Custom prompts',
  },
  // What the actor's sessions run now: a version, or the Default prompt.
  runsNow: {
    title: 'Runs now',
    version: '{{name}}, version {{number}}',
    default: DEFAULT_PROMPT,
    open: 'Open',
  },
  // Back to the default asks first: the prompt and its versions stay.
  backToDefault: {
    action: 'Back to the default',
    title: 'Go back to the Default prompt?',
    description:
      'Your {{actor}} sessions run the Default instructions from the next one. {{name}} and its versions stay in your library.',
    confirm: 'Go back to the default',
  },
  // The member's Custom prompts of the actor, newest first.
  custom: {
    title: 'Your Custom prompts',
    version: 'v{{number}} · draft changed {{when}}',
    noVersion: 'No version yet · draft changed {{when}}',
    // A first version's prompt, migrated: it repeats what the Core instructions now say.
    review: 'Review before activating',
    active: 'Active',
    actions: MORE_ACTIONS,
  },
  // The menu of a Custom prompt's row.
  menu: {
    openStudio: 'Open in the Studio',
    duplicate: 'Duplicate',
    rename: 'Rename',
    activate: 'Activate…',
    archive: 'Archive',
    // Its versions, read when the menu opens.
    reading: 'Reading its versions…',
    // The prompt holding the active version is never archived.
    archiveActive: 'Go back to the default or activate another prompt first',
  },
  // Duplicate makes a new prompt from the latest version (a prompt with none has no Duplicate).
  duplicate: {
    name: '{{name}} (copy)',
  },
  rename: {
    label: 'Name of {{name}}',
    hint: 'Enter saves, Escape cancels.',
    invalid: 'Name the prompt.',
  },
  archive: {
    title: 'Archive {{name}}?',
    description:
      'It leaves your library. Its versions stay readable from the sessions that ran them. You cannot undo this.',
    confirm: 'Archive',
  },
  // Activating a version is the page's primary action, and asks first: every session of the actor
  // runs it from the next one.
  activate: {
    open: 'Activate…',
    none: 'Save a version first',
    version: 'Version {{number}}',
    versionDescribed: 'Version {{number}} · {{description}}',
    runsNow: 'Version {{number}} runs now',
    title: 'Activate version {{number}} of {{name}}?',
    insteadOfDefault:
      'Your {{actor}} sessions run it from the next one, in every project of yours, instead of the Default prompt. A session already running keeps its prompt.',
    insteadOfVersion:
      'Your {{actor}} sessions run it from the next one, in every project of yours, instead of {{name}}, version {{number}}. A session already running keeps its prompt.',
    confirm: 'Activate version {{number}}',
  },
  // The Default prompt, the last row of the list.
  defaultRow: {
    title: DEFAULT_PROMPT,
    meta: 'Tillerly’s · Core instructions and Default instructions',
  },
  // The Default prompt chosen, read-only.
  defaultDetail: {
    title: 'Default prompt of the {{actor}}',
    core: 'Core instructions',
    // One sentence on what the member cannot change, and why it is not shown (D170).
    coreNote:
      'Core instructions: how a session talks to Tillerly. Always sent first, never edited.',
    viewCore: 'View core instructions',
    hideCore: 'Hide core instructions',
    // The Default instructions as the Markdown that is sent, instead of the document.
    source: 'Source',
    instructions: 'Default instructions',
    revision: 'revision {{revision}}',
    create: 'Customize default',
  },
  // A Custom prompt chosen.
  detail: {
    fromDefault: 'From the Default instructions of {{date}}',
    versions: 'Versions',
    noVersions: 'No version yet.',
    noDescription: 'No description',
    draftChanged: 'Draft changed',
    versionCount: 'Versions',
    // Opened from a session that ran it: out of the library, read-only.
    archived: 'Archived prompt · read-only',
    archivedDescription: 'The sessions that ran it still show it.',
  },
  // A prompt of the first version, migrated (fromFirstVersion): the protocol it guarded is in the
  // Core instructions now, which no Custom prompt can drop.
  migrated: {
    title: 'This prompt is your first version’s',
    description:
      'It repeats the protocol that is now in the Core instructions: review it before activating, or it is said twice.',
  },
  // New prompt: blank, from the Default instructions, or from one of the member's versions.
  newPrompt: {
    open: 'New prompt',
    // The ways to start (D170): each named by what it does, with one sentence, the default first.
    fromDefault: 'Start from the default',
    fromDefaultNote: 'A copy of Tillerly’s instructions, ready to change. Recommended.',
    blank: 'Start from scratch',
    blankNote: 'An empty page: write your instructions, or compose them from blocks.',
    fromVersion: 'Start from one of your versions…',
    fromVersionNote: 'A copy of a version you saved.',
    title: 'New prompt of the {{actor}}',
    name: 'Name',
    // Its first name: "Resolver prompt", then "Resolver prompt 2"…
    defaultName: '{{actor}} prompt',
    numberedName: '{{actor}} prompt {{number}}',
    startFrom: 'Start from',
    sources: {
      blank: 'Blank',
      default: 'The default',
      version: 'A version',
    },
    version: 'Version',
    chooseVersion: 'Choose a version',
    // A version is offered only once one of the actor's prompts has one.
    noVersion: 'None of your {{actor}} prompts has a version yet.',
    versionOption: '{{name}} · version {{number}}',
    invalidName: 'Name the prompt.',
    invalidVersion: 'Choose a version to start from.',
    create: 'Create',
  },
  // An actor with no Custom prompt.
  empty: {
    description:
      'No Custom prompt of the {{actor}} yet. Its sessions run the Default prompt. Write your own instructions, starting from the default or from a blank page.',
    fromDefault: 'Customize default',
    blank: 'Start from scratch',
  },
  // The library could not be read: what runs is unaffected.
  error: {
    description: 'Your prompts could not be read. The Default prompt still runs.',
    retry: 'Try again',
  },
  // The Prompt Studio (07-PROMPTS.md §2): one Markdown text, five views of it (D170), its draft saved by
  // itself. "Draft", "Version", "Active version", "Effective prompt" and "Policy" are CONTEXT.md's.
  studio: {
    // The document and the two panels opened beside it, for a screen reader.
    editor: 'Editor',
    blocks: 'Block library',
    versions: 'Versions',
    // The header's button of the Version History.
    openHistory: 'History',
    // The header's primary action on a version read that does not run (D170).
    activateVersion: 'Activate version {{number}}',
    text: 'Text of {{name}}',
    active: 'Active · v{{number}}',
    notActive: 'Not active',
    modes: {
      label: 'View',
      // The document drawn while it is typed (D170); Markdown is its source.
      edit: 'Edit',
      markdown: 'Markdown',
      preview: 'Preview',
      split: 'Split',
      // The text as its sections, moved whole.
      outline: 'Outline',
    },
    // The slash menu of the document (D170): what `/` at the start of a line offers.
    slash: {
      formats: 'Write',
      heading: 'Heading',
      bulleted: 'Bulleted list',
      numbered: 'Numbered list',
      quote: 'Quote',
      code: 'Code block',
      blocks: 'Insert a block',
    },
    toolbar: {
      label: 'Editor tools',
      placeholders: 'Placeholders',
      undo: 'Undo',
      redo: 'Redo',
      search: 'Search',
      // Opens the Block Library beside the document, and closes it again.
      addBlocks: 'Add blocks',
    },
    // The Block Library, the side panel Add blocks opens (07-PROMPTS.md): the platform's built-in blocks and the
    // member's own, inserted as plain Markdown — a copy, never a link (CONTEXT.md, Prompt block).
    // "Built-in" and "Yours" are the brief's words for the two origins.
    blockLibrary: {
      search: 'Search blocks',
      actor: 'For',
      everyActor: 'Every agent',
      origin: 'Which blocks',
      origins: {
        all: 'All',
        builtin: 'Built-in',
        custom: 'Yours',
      },
      groups: {
        everyActor: 'For every agent',
        actor: 'For the {{actor}}',
        someActors: 'For some agents',
        custom: 'Yours',
      },
      // A row: its handle drags it into the text or the outline; Insert is the keyboard's way.
      insert: 'Insert {{name}}',
      // Said to a screen reader once a block is in: Insert keeps the focus in the panel, so the line
      // tells where it went — and differs from one insertion to the next, so each is said.
      inserted: '{{name}} inserted; the cursor is on line {{line}}.',
      showAll: 'Show all',
      showLess: 'Show less',
      actions: MORE_ACTIONS,
      menu: {
        edit: 'Edit',
        duplicate: 'Duplicate',
        duplicateAsYours: 'Duplicate as yours',
        delete: 'Delete',
      },
      delete: {
        title: 'Delete the block {{name}}?',
        description: 'Prompts that inserted it keep their text.',
        confirm: 'Delete',
      },
      newBlock: 'New block',
      none: 'No block here yet. Create one with New block.',
      noMatch: 'No block matches “{{q}}”. Clear the search, or create it with New block.',
      clear: 'Clear the search',
      // The panel's own failure: the editor stays usable.
      error: 'The blocks could not be read. Your text is not affected.',
      retry: 'Try again',
      // New block, Edit: its name, description, actors and text, checked by the API's contract.
      dialog: {
        newTitle: 'New block',
        editTitle: 'Edit {{name}}',
        name: 'Name',
        description: 'Description, optional',
        actors: 'For',
        text: 'Text',
        textLabel: 'Text of the block',
        create: 'Create block',
        save: 'Save block',
        invalidName: 'A name of 1 to {{max}} characters.',
        invalidDescription: 'At most {{max}} characters.',
        invalidActors: 'Choose at least one agent.',
        invalidText: 'Write the block’s text.',
      },
    },
    // The draft's state, in the header: a glyph and a word.
    draft: {
      saved: 'Draft saved',
      unsaved: 'Unsaved changes',
      saving: 'Saving…',
      failed: 'Draft not saved',
      conflict: 'Changed elsewhere',
      savedAt: 'Saved at {{time}}',
      retry: 'Try again',
    },
    // The status line, under the text.
    status: {
      characters_one: '{{length}} of {{max}} character',
      characters_other: '{{length}} of {{max}} characters',
      // The API refuses a draft over the bound (saveDraftBodySchema): it is not sent until shorter.
      tooLong_one: 'Too long by {{excess}} character · the draft is not saved',
      tooLong_other: 'Too long by {{excess}} characters · the draft is not saved',
      position: 'Ln {{line}}, Col {{column}}',
      unknown_one: '{{count}} unknown placeholder',
      unknown_other: '{{count}} unknown placeholders',
      // The editor keeps the line breaks the text came with.
      crlf: 'Windows line breaks are kept',
    },
    // Another tab or window saved the draft since this one read it (409 DRAFT_CHANGED): never
    // overwritten, the member chooses.
    conflict: {
      title: 'This draft was changed in another tab or window',
      description: 'Your last changes are not saved.',
      copy: 'Copy my text',
      copied: 'Your text is copied.',
      load: 'Load the saved draft',
    },
    preview: {
      this: 'This prompt',
      effective: 'Effective prompt',
      kind: 'What the preview shows',
      // The preview never fetches what a text names.
      image: 'Image: {{alt}} ({{url}}) — not loaded in the preview',
      htmlTitle: 'HTML is shown as text',
      html: 'The preview runs none, and the agent reads it as written.',
    },
    // Preview › Effective prompt: what a session of the actor is told, never filled.
    effective: {
      policy: 'Your Policy note for the {{actor}}',
      noPolicy: 'Your Policy adds nothing to the {{actor}}’s prompt.',
      openPolicies: 'Open Policies',
      edit: 'Edit',
      placeholders: 'Placeholders',
      noPlaceholders: 'This text names no placeholder.',
      unknown: 'Not filled for the {{actor}}',
    },
    // Blocks: the outline of the text, its sections moved as ranges of text.
    outline: {
      label: 'Sections of the prompt',
      preamble: 'Before the first heading · stays first',
      smallerMoves: 'Paragraphs and list items move in Markdown.',
      insertHere: 'Insert here',
      moveUp: 'Move {{title}} up',
      moveDown: 'Move {{title}} down',
      fold: 'Show the text of {{title}}',
      edit: 'Edit {{title}} in Markdown',
      lines_one: '{{lines}} line',
      lines_other: '{{lines}} lines',
      newSection: '## New section',
      lineBreakAdded: 'A line break was added at the end of {{title}} so it stays a section.',
    },
    // Save version: the draft as the API has it becomes the next version.
    saveVersion: {
      open: 'Save version',
      title: 'Save the draft as version {{number}}',
      description: 'Description, optional',
      placeholder: 'What changed, for you in a month',
      count: '{{length}} of {{max}} characters',
      confirm: 'Save version {{number}}',
      unknown:
        'These placeholders are not filled for the {{actor}}: {{names}}. Fix them to save a version.',
      saved: 'Version {{number}} saved',
    },
    // The header's second action: the newest version, when it is not the one that runs.
    activate: 'Activate v{{number}}',
    // A version opened read-only (?version=n), from the history or a session's Prompt fact.
    version: {
      title: 'Version {{number}} · saved {{date}} · read-only',
      back: 'Back to the draft',
    },
    // The Version History, the side panel History opens: the draft, the versions newest first, the Default
    // instructions the prompt started from and the current ones. "Original default" is said in words:
    // "the Default instructions it started from" (07-PROMPTS.md, Words).
    history: {
      // Under the draft's row, while the prompt has no version (D170).
      noVersion: 'Versions appear here once you save one. Only a saved version can be activated.',
      draft: 'Draft',
      version: 'Version {{number}}',
      active: 'Active version',
      origin: 'Default instructions it started from',
      default: 'Current Default instructions',
      // The draft's row: when it changed, and whether it differs from the newest version.
      draftChanged: 'Changed {{when}}',
      draftVersus: 'Changed {{when}} · {{versus}}',
      changedSince: 'changed since v{{number}}',
      sameAs: 'same as v{{number}}',
      originLine: '{{revision}} · {{date}}',
      // The hash the prompt started from, against the Default instructions' now.
      unchanged: 'Unchanged',
      defaultChanged: 'Changed since this prompt started',
      // The Default instructions opened read-only (?version=origin, ?version=default).
      readOnly: '{{name}} · read-only',
      actions: MORE_ACTIONS,
      compareWithDraft: 'Compare with the draft',
      compareWithActive: 'Compare with the active version',
      activate: 'Activate',
      // The foot: two sides chosen (compare.first, compare.second), then compared.
      compare: 'Compare…',
      compareConfirm: 'Compare',
    },
    // Two texts compared (@codemirror/merge), read-only both sides.
    compare: {
      first: 'Compare',
      second: 'with',
      layout: 'Layout',
      sideBySide: 'Side by side',
      unified: 'Unified',
      next: 'Next change',
      previous: 'Previous change',
      close: 'Close',
      changes_one: '{{changes}} change',
      changes_other: '{{changes}} changes',
      // CodeMirror's own phrase for a folded run: it puts the count where "$" is.
      unchangedLines: '$ unchanged lines',
      same: 'No change between {{first}} and {{second}}.',
      // A side inside a sentence.
      inSentence: {
        draft: 'the draft',
        version: 'version {{number}}',
        active: 'the active version',
        origin: 'the Default instructions it started from',
        default: 'the current Default instructions',
      },
    },
    // Restore, asked first: the version's text becomes the next version and the draft (its
    // POST …/restore); the versions after it stay.
    restore: {
      title: 'Restore version {{number}} as version {{next}}?',
      description:
        'Its text becomes version {{next}} and your draft. Your draft’s text now is replaced: save it as a version first if you want to keep it.',
      descriptionKept_one:
        'Its text becomes version {{next}} and your draft. Version {{later}} stays as it is. Your draft’s text now is replaced: save it as a version first if you want to keep it.',
      descriptionKept_other:
        'Its text becomes version {{next}} and your draft. Versions {{later}} stay as they are. Your draft’s text now is replaced: save it as a version first if you want to keep it.',
      confirm: 'Restore as version {{next}}',
      done: 'Version {{next}} restored from version {{number}}',
    },
    archived: {
      duplicate: 'Duplicate as a new prompt',
    },
    // Leaving with the last changes not in the draft.
    leave: {
      title: 'Leave without saving?',
      description: 'Your last changes are not in the draft yet.',
      keep: 'Keep editing',
      discard: 'Discard',
    },
    error: {
      description:
        'This prompt could not be read. Your draft is safe on the server. Try again, or go back to your prompts.',
      retry: 'Try again',
      back: 'Back to the Library',
    },
  },
  // What each placeholder is filled with (07-PROMPTS.md: the meanings are the web's words).
  // A plan's repositoryPath1, repositoryPath2… share one; a name with none shows alone.
  placeholders: {
    ticketProjectKey: 'the key of the project’s ticket tracker project',
    ticketLabel: 'the label the project’s tickets carry',
    baseBranch: 'the base branch of the session’s project',
    newTicketFields: 'the fields a new ticket is given',
    ticketTitleFormat: 'how a new ticket’s title is written',
    repoName: 'the repository’s name, in every session',
    codeHostRepo: 'the repository’s path on its code host',
    codeHostName: 'the code host’s name',
    pullRequestCreateUrl: 'the address that opens a pull request',
    resolverNumber: 'this resolver’s number',
    resolverCount: 'how many resolvers run at once',
    triageWindow: 'how far back the triage reads',
    ticketSelection: 'which ticket the session works on',
    ticketKeyExample: 'an example of a ticket’s key',
    ciConfigFiles: 'the repository’s CI configuration files',
    documentationPages: 'the documentation pages of the repository',
    ticketsGuide: 'how to use the ticket tracker connected',
    documentationGuide: 'how to use the documentation connected',
    logsGuide: 'how to use the logs connected',
    harnessRulesFiles: 'the rules files the harness reads',
    repoPath: 'the repository’s folder on the machine the session runs on',
    worktreesDir: 'the folder of the session’s worktrees',
    planTitle: 'the plan’s title',
    repositories: 'the plan’s repositories',
    ticketSummaryFormat: 'how a ticket’s summary is written',
    epic: 'the plan’s epic',
    repositoryPath: 'the folder of one of the plan’s repositories',
  },
} as const;
