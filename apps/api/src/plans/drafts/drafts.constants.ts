// The fields of a planned ticket its tracker shows: editing one of a published ticket marks it changed.
export const TRACKER_FIELDS = [
  'title',
  'impactedService',
  'storyPoints',
  'priority',
  'description',
  'position',
] as const;
