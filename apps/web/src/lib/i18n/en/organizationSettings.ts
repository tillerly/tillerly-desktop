// Settings › Organization (D119): what holds for everyone in the organization.
export const organizationSettings = {
  page: {
    title: 'Organization settings',
    description: 'What holds for everyone in {{organization}}.',
  },
  // The same page in a person's own tenant: the person sets it for their own work alone, and no
  // organization is named.
  personalPage: {
    title: 'Personal settings',
    description: 'What holds for your own work, outside any organization.',
  },
  // The log retention (CONTEXT.md): the log goes, the session's row stays — said so that an admin
  // knows what a shorter retention costs, and a member what is kept of their sessions.
  retention: {
    title: 'Log retention',
    description:
      'What an agent did in a session: its lines are deleted this long after the session finishes. Its status, cost and final report stay.',
    label: 'Keep the logs for',
    days_one: '{{count}} day',
    days_other: '{{count}} days',
    kept_one:
      'The logs are kept for {{count}} day after their session finishes. An organization admin changes it.',
    kept_other:
      'The logs are kept for {{count}} days after their session finishes. An organization admin changes it.',
    // Asked before a shorter retention: the loop deletes within the hour, and nothing brings them back.
    lower: {
      title_one: 'Delete the logs older than {{count}} day?',
      title_other: 'Delete the logs older than {{count}} days?',
      description_one:
        'The logs of the sessions that finished more than {{count}} day ago are deleted within the hour, and cannot be brought back.',
      description_other:
        'The logs of the sessions that finished more than {{count}} days ago are deleted within the hour, and cannot be brought back.',
      confirm_one: 'Keep {{count}} day',
      confirm_other: 'Keep {{count}} days',
    },
  },
} as const;
