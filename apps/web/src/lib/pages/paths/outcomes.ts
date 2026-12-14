// Outcomes, in the sidebar (D149): what the agents delivered, at what cost.
export const OUTCOMES_PATH = '/outcomes';

// Outcomes with the search of a URL: a breakdown's row, a period chosen.
export const outcomesPathOf = (params: URLSearchParams): string =>
  `${OUTCOMES_PATH}?${params.toString()}`;
