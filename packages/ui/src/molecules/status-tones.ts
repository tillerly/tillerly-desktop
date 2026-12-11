import type { VariantProps } from 'class-variance-authority';
import type { Namespace, ParseKeys } from 'i18next';
import type { badgeVariants } from '@tillerly/ui/atoms/badge';
import type { GlyphState } from './StatusGlyph';

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

// The tone of a state (CONTEXT.md, Dashboard): what it tells the person, never which state it is.
// Three shapes: in progress is the primary badge, a problem the destructive one, every other tone
// an outline badge marked by the glyph of what it tells (D139, 01-PRINCIPLES §3): the person's
// turn, somebody else's, done; a state with nothing to say carries its words alone.
export type Tone = 'accent' | 'err' | 'needs-you' | 'ok' | 'waiting' | 'neutral';

// A state as a feature's label table gives it: its tone, and the key of its words in the feature's
// namespace (a key, never a sentence: the component renders it). Generic over the namespace, so the
// design system holds no domain word.
export interface ToneLabel<NS extends Namespace, K extends ParseKeys<NS> = ParseKeys<NS>> {
  tone: Tone;
  label: K;
}

export const BADGE_VARIANT: Record<Tone, BadgeVariant> = {
  accent: 'default',
  err: 'destructive',
  neutral: 'outline',
  'needs-you': 'outline',
  ok: 'outline',
  waiting: 'outline',
};

// The glyph that marks an outline badge; the primary and destructive badges, and a state with
// nothing to say, carry none.
export const TONE_GLYPH: Record<Tone, GlyphState | null> = {
  accent: null,
  err: null,
  neutral: null,
  'needs-you': 'needs-you',
  ok: 'done',
  waiting: 'waiting',
};

// The pill an outline badge is painted as: a state that is done or ok on pale green with a soft green
// border (D148), the others the outline badge as it is.
export const TONE_PILL: Record<Tone, string | null> = {
  accent: null,
  err: null,
  neutral: null,
  'needs-you': null,
  ok: 'border-success-soft bg-success-tint',
  waiting: null,
};
