// What a member of the example is doing, as Settings › Teams shows it beside their row.
export interface MemberActivityFigures {
  enabledProjects: number;
  activeBuilderTickets: number;
  costLast7DaysUsd: number;
}

// The people's state of a tenant the routes change: its members deactivated.
export interface PeopleState {
  deactivated: Set<string>;
}
