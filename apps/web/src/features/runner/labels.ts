import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { RunnerPresence } from './pairing';
import type { WorktreeSummary } from './worktree-detail';
import type { ParseKeys } from 'i18next';

// The words and glyphs of Settings › Runner, by state: a Runner's presence — its word and its glyph
// (D139) — and a worktree's state in one word.
//
// How a Runner's presence reads, first on its status line.
export const PRESENCE_LABEL: Record<RunnerPresence, ParseKeys<'runner'>> = {
  online: 'presence.online',
  connecting: 'presence.connecting',
  offline: 'presence.offline',
};

// Its glyph (D139): online is connected, done; connecting, at work within seconds (D75); offline, the
// member's sessions wait, a problem.
export const PRESENCE_GLYPH: Record<RunnerPresence, GlyphState> = {
  online: 'done',
  connecting: 'running',
  offline: 'failed',
};

// A worktree's state in one word, on its row.
export const WORKTREE_SUMMARY: Record<WorktreeSummary, ParseKeys<'runner'>> = {
  removing: 'worktrees.summary.removing',
  inUse: 'worktrees.summary.inUse',
  unread: 'worktrees.summary.unread',
  changed: 'worktrees.summary.changed',
  clean: 'worktrees.summary.clean',
};
