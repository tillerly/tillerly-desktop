// Pause, Resume and Stop now (D204): the person's sessions, held or ended, from the sidebar, Settings ›
// This machine and the alert of a session that waits.
export const pause = {
  // The menu's button in the sidebar, which shows only its glyph.
  menu: 'Pause or resume your sessions',
  // The same on Settings › This machine, by what it opens on.
  running: 'Pause',
  paused: 'Paused',
  choices: {
    start: 'Resume',
    // The sessions running finish: no other starts.
    finish: 'Pause',
    stop: 'Stop now…',
  },
  stop: {
    title: 'Stop your sessions now?',
    description_one: 'The session running stops. No other starts until you resume.',
    description_other: 'The {{count}} sessions running stop. No other starts until you resume.',
    confirm: 'Stop now',
  },
} as const;
