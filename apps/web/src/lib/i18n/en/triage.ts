// The Triage page: the projects whose errors a triage reads, the member's own schedule of
// each (D39: every member schedules their triage), the triages run in the sidebar, and the one chosen
// beside them.
export const triage = {
  title: 'Triage',
  // The page's promise: a triage claims an error before it files its bug, so two triages of one
  // repository never file it twice (D107).
  description: 'One bug per new error. Never two.',
  // The page a sentence of Triage sends the member to, its link (ProjectsSettingsLink): where a project
  // is enabled and its Logs connector chosen.
  projectsLink: 'Settings › Projects',
  new: {
    // At the foot of the sidebar, and in ⌘K.
    open: 'New triage',
    title: 'New triage',
    // How far back is each member's own, set from the project's row; the project's field says it
    // for the one chosen.
    description:
      'It reads the errors since the last triage of the project that succeeded, at most as far back as your schedule of it says.',
    project: 'Project',
    window_one: 'Reads back at most {{count}} hour, as your schedule of it says.',
    window_other: 'Reads back at most {{count}} hours, as your schedule of it says.',
    run: 'Run',
    queued: 'Triage of {{name}} queued',
    // No project a triage can read, in the dialog.
    none: 'No enabled project has a Logs connector: choose one on',
  },
  projects: {
    title: 'Projects',
    empty: 'No project is enabled: enable one on',
    columns: {
      project: 'Project',
      schedule: 'Your schedule',
      now: 'Now',
    },
    // Under the project's name: the connector its errors are read in.
    logs: 'Logs · {{name}}',
    // A Logs connector never tested: a schedule is taken on it, its first triage is where it fails.
    logsNotChecked: 'Logs · {{name}} not checked yet',
    noLogs: 'No Logs connector',
    now: {
      // A triage running now, or queued — waiting for its Runner —: a link to its session.
      active: 'Running · started {{time}}',
      queued: 'Queued · {{time}}',
      idle: 'Idle',
      noLogs: '—',
    },
    // Under the rows: why a project's schedule is disabled, and where to change it.
    footnote: 'Only enabled projects with a Logs connector can be triaged. Add one in',
    menu: 'Actions for {{name}}',
    window: 'Reads back at most…',
  },
  schedule: {
    // The toggle of a row, for a screen reader.
    label: 'Your schedule of {{name}}',
    choice: {
      off: 'Off',
      every_one: '{{count}} h',
      every_other: '{{count}} h',
    },
    // Saved as it is chosen: a refusal is said, and the row goes back to what the API holds.
    notSaved: 'Your schedule of {{name}} was not saved',
  },
  // How far back a triage reads, on its schedule and by hand, so set whether it is on or off.
  window: {
    title: 'How far back {{name}} is read',
    label: 'Reads back at most',
    description:
      'A triage reads the errors since the last one that succeeded, at most this far back: on its schedule, and when you start one with New triage.',
    option_one: '{{count}} hour',
    option_other: '{{count}} hours',
    save: 'Save',
    saved: 'How far back {{name}} is read saved',
  },
  list: {
    title: 'Past triages',
    empty: 'No triage yet: start one with New triage.',
    // Under a triage's project: at work now, or when it started and what it found.
    line: {
      queued: 'Now · queued',
      running: 'Now · running',
      bugs_one: '{{when}} · {{count}} bug filed',
      bugs_other: '{{when}} · {{count}} bugs filed',
      nothingNew: '{{when}} · nothing new',
      failed: '{{when}} · failed',
      cancelled: '{{when}} · cancelled',
    },
  },
  // Who started a triage, after when.
  trigger: {
    manual: 'by hand',
    schedule: 'on a schedule',
  },
  detail: {
    // The detail pane, for a screen reader, and the button that opens it on a narrow window.
    label: 'Triage',
    open: 'Details',
    when: '{{when}} · {{trigger}}',
    title: 'Triage of {{name}}',
    bugs_zero: 'No bug filed',
    bugs_one: '{{count}} bug filed',
    bugs_other: '{{count}} bugs filed',
    bugsIn_zero: 'No bug filed',
    bugsIn_one: '{{count}} bug filed in {{tracker}}',
    bugsIn_other: '{{count}} bugs filed in {{tracker}}',
    // A triage queued or running: it has filed nothing yet, or may file more.
    bugsSoFar_zero: 'No bug filed yet',
    bugsSoFar_one: '{{count}} bug filed so far',
    bugsSoFar_other: '{{count}} bugs filed so far',
    bugsSoFarIn_zero: 'No bug filed yet',
    bugsSoFarIn_one: '{{count}} bug filed in {{tracker}} so far',
    bugsSoFarIn_other: '{{count}} bugs filed in {{tracker}} so far',
    owner: 'Owner',
    status: 'Status',
    time: 'Time',
    cost: 'Cost',
    openRun: 'Open the session',
    delete: 'Delete this triage',
    // Delete waits for the triage to end: it is stopped on its session.
    // Its session offers Stop while it runs, Cancel while it is queued.
    deleteWhileActive: 'Stop or cancel it on its session to delete it.',
    empty: 'No triage yet: start one with New triage.',
  },
  delete: {
    title: 'Delete this triage?',
    // What is lost, and what is not: its cost stays in the totals.
    description:
      'Its session leaves this list and its log is deleted. Its cost stays in the totals, and the bugs it filed stay on the tracker and on Work.',
    confirm: 'Delete',
    deleted: 'Triage deleted',
  },
} as const;
