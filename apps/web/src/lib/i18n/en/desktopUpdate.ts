// Tillerly Desktop's update (D173): the approved words, verbatim. A version is a figure of the
// sentence, never concatenated.
export const desktopUpdate = {
  // In place of the dashboard, under the minimum the API supports.
  required: {
    title: 'Update Tillerly to keep working',
    unsupported:
      'This version ({{version}}) is no longer supported. Version {{minimum}} or newer is needed.',
    updateNow: 'Update now',
    sessionsKeep: 'Your sessions keep running on this machine until you update.',
    downloading: 'Downloading {{version}}…',
    ready: 'Tillerly restarts to finish the update.',
  },
  // At the top of the dashboard, a newer version out.
  banner: {
    available: 'Tillerly {{version}} is available.',
    downloading: 'Downloading Tillerly {{version}}… {{percent}}%',
    ready: 'Tillerly {{version}} is ready.',
    download: 'Download',
    restart: 'Restart to update',
    later: 'Later',
  },
  // Both say a download that failed, and offer it again.
  failed: 'The download did not finish.',
  tryAgain: 'Try again',
} as const;
