import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';

// The paths of the frame, which no feature owns: the root, which opens on what the person reaches,
// and Settings, the one entry of the sidebar for what is set once, whose sections are the pages of
// their features under it. The API's alerts link to Settings, so its link is the one owner.
export const ROOT_PATH = '/';

export const SETTINGS_PATH = ALERT_LINKS.settings;
