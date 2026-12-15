import type { DesktopRelease } from './desktop-versions.interface';

// Every version of Tillerly Desktop released, and the day it was: a row written at each release
// of the server, which is released first (D126), never read from the network nor a table. A version
// the server does not know yet — newer than its last row — is supported. None is released yet: no
// version is under a minimum.
export const DESKTOP_RELEASES: readonly DesktopRelease[] = [];

// How long a version stays supported once a newer one is released: then the minimum passes it.
export const DESKTOP_SUPPORT_DAYS = 90;

// A Tillerly Desktop older than the API supports (D173): any /api request whose
// `Tillerly-Client` names its version is answered 426 Upgrade Required, with this code and the
// version it must reach.
export const DESKTOP_UPDATE_REQUIRED = 'UPDATE_REQUIRED';
export const DESKTOP_UPDATE_REQUIRED_STATUS = 426;
