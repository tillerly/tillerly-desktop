// The words of Outcomes (D149), in the first language: CONTEXT.md's Outcomes, Time to
// merge and Previous period, and the agents by their names.
export const outcomes = {
  title: 'Outcomes',
  // The question the page answers (the brief).
  description:
    'What the agents delivered over these days, at what cost, and whether it is getting better.',
  scope: {
    label: 'Whose figures',
    // The viewer's own figures, whoever they are.
    me: 'Me',
  },
  period: {
    label: 'Period',
    // A period that is no preset: its first and last days.
    range: '{{from}} – {{to}}',
    presets: {
      last7: 'Last 7 days',
      last30: 'Last 30 days',
      last90: 'Last 90 days',
      thisYear: 'This year',
      last12Months: 'Last 12 months',
      allTime: 'All time',
    },
    // The calendar's: one day is a period too, from a day to the same day.
    pick: 'Pick the first and the last day, or one day.',
    apply: 'Show these days',
  },
  bucket: {
    label: 'Granularity',
    day: 'Day',
    week: 'Week',
    month: 'Month',
    // Why Day is disabled, beside it.
    dayTooLong: 'By day up to 366 days',
  },
  metrics: {
    spent: 'Spent',
    merged: 'Merged through the Builder',
    pullRequests: 'Pull requests merged',
    costPerTicket: 'Cost per merged ticket',
    timeToMerge: 'Time to merge',
    followUps: 'Follow-up sessions per ticket',
    humanActions: 'Human actions per ticket',
    interrupted: 'Interrupted sessions',
    runnerWait: 'Wait for an offline machine',
    sessions: 'Sessions',
  },
  // The change of a figure on the previous period: the arrow and the share, and whether that
  // is better or worse for this figure — said in words too, never by the colour alone.
  change: {
    up: 'Up {{share}}',
    down: 'Down {{share}}',
    flat: 'No change',
    better: '{{change}} · better',
    worse: '{{change}} · worse',
    // Nothing to compare with: the previous period had none of it.
    none: 'Nothing before to compare',
  },
  tiles: {
    label: 'Figures over the period',
    // The wait for an offline machine is measured since RunBlocked was first written (D150).
    measuredSince: 'Measured since {{day}}',
    notMeasured: 'Not measured yet',
  },
  chart: {
    // The chart's heading: the figure chosen, by the granularity.
    title: {
      day: '{{metric}}, by day',
      week: '{{metric}}, by week',
      month: '{{metric}}, by month',
    },
    previous: 'Previous period',
    view: {
      label: 'Show as',
      chart: 'Chart',
      table: 'Table',
    },
    // The table of the chart's points.
    columns: {
      bucket: 'From',
      value: 'This period',
      previous: 'Previous period',
    },
    // The legend of Spent, stacked by the agents of its sessions.
    agents: {
      triage: 'Triage',
      resolver: 'Resolver',
      planner: 'Planner',
      publisher: 'Publisher',
    },
    value: 'This period',
  },
  breakdown: {
    teams: 'Teams',
    members: 'Members',
    name: 'Name',
    // The heads of its columns, short as the wireframe writes them: the tiles say them whole.
    columns: {
      spent: 'Spent',
      merged: 'Merged',
      pullRequests: 'PRs merged',
      costPerTicket: '$ / ticket',
      timeToMerge: 'To merge',
      followUps: 'Follow-ups',
    },
  },
  quiet: {
    title: 'Nothing in this period',
    description: 'No session ran and nothing was merged on these days. Try a longer period.',
    // The period shown begins on or before the first day of the history: no longer one is offered,
    // and none is asked for.
    longest: 'No session ran and nothing was merged on these days.',
  },
} as const;
