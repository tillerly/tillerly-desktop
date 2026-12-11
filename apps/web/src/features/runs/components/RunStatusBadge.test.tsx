import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { RunStatusBadge } from './RunStatusBadge';

// The glyph that marks the badge of a state (D139, 01-PRINCIPLES §3): the shape of what it tells,
// beside its words, never a colour alone.
const glyphOf = (words: string) =>
  screen.getByText(words).querySelector('[data-glyph]')?.getAttribute('data-glyph') ?? null;

describe('RunStatusBadge', () => {
  test('Given a queued session, when its badge shows, then Queued is marked by the hollow ring of a wait on somebody else', () => {
    render(<RunStatusBadge status="queued" />);
    expect(glyphOf('Queued')).toBe('waiting');
  });

  test('Given a queued session with a blocked reason, when its badge shows, then Waiting is marked by the dot of what needs the member', () => {
    render(<RunStatusBadge status="queued" blocked />);
    expect(glyphOf('Waiting')).toBe('needs-you');
  });

  test('Given a finished session, when its badge shows, then it is marked by the check of done', () => {
    render(<RunStatusBadge status="succeeded" />);
    expect(glyphOf('Succeeded')).toBe('done');
  });

  test('Given a cancelled session, when its badge shows, then its words alone say it: a state with nothing to say has no glyph', () => {
    render(<RunStatusBadge status="cancelled" />);
    expect(glyphOf('Cancelled')).toBeNull();
  });
});
