import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { SectionOutline, type OutlineWords } from './SectionOutline';
import { outlineOf, sectionNamesOf, type OutlineEdit } from './section-outline';

// The outline's sections open and folded: one open stays open when a section is inserted above it or
// it moves, and no other opens in its place. `sectionNamesOf`: what names a section whatever stands
// before it — its path of headings, two that read the same told apart.
const TEXT = '# Rules\n\nThe rules.\n\n# Steps\n\nThe steps.\n\n# Notes\n\nThe notes.\n';

const WORDS: OutlineWords = {
  label: 'Outline',
  preamble: 'Before the first heading',
  smallerMoves: 'Smaller moves are made in Markdown',
  insertHere: 'Insert here',
  moveUp: (title) => `Move ${title} up`,
  moveDown: (title) => `Move ${title} down`,
  fold: (title) => `Fold ${title}`,
  edit: (title) => `Edit ${title}`,
  lines: (count) => `${count} lines`,
  newSection: '# New section',
};

// The changes of an edit applied to a text, the last one first: their positions are the text's before.
const applied = (text: string, { changes }: OutlineEdit): string =>
  changes
    .toSorted((a, b) => b.from - a.from)
    .reduce((now, { from, to, insert }) => now.slice(0, from) + insert + now.slice(to), text);

// The outline over a text its edits change, as the Studio's editor does.
const Edited = () => {
  const [text, setText] = useState(TEXT);
  return (
    <SectionOutline
      text={text}
      readOnly={false}
      words={WORDS}
      onEdit={(edit) => setText((now) => applied(now, edit))}
      onOpen={() => undefined}
      onChoose={() => undefined}
    />
  );
};

const openSections = (): (string | null)[] =>
  within(screen.getByRole('list', { name: 'Outline' }))
    .getAllByRole('button', { expanded: true })
    .map((button) => button.getAttribute('aria-label'));

afterEach(cleanup);

describe('SectionOutline: the sections open', () => {
  test('Given a section open, when one is inserted above it, then it stays open, and it alone', () => {
    render(<Edited />);
    fireEvent.click(screen.getByRole('button', { name: 'Fold Steps' }));

    fireEvent.click(screen.getAllByRole('button', { name: 'Insert here' })[0]);

    expect(screen.getByRole('button', { name: 'Fold New section' })).toBeTruthy();
    expect(openSections()).toEqual(['Fold Steps']);
    expect(screen.getByText(/The steps\./)).toBeTruthy();
  });

  test('Given a section open, when it is moved up, then it stays open, and the one it passed stays folded', () => {
    render(<Edited />);
    fireEvent.click(screen.getByRole('button', { name: 'Fold Steps' }));

    fireEvent.click(screen.getByRole('button', { name: 'Move Steps up' }));

    expect(openSections()).toEqual(['Fold Steps']);
  });

  test('Given a section open, when it is folded again, then none is open', () => {
    render(<Edited />);
    fireEvent.click(screen.getByRole('button', { name: 'Fold Steps' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fold Steps' }));

    expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
  });
});

describe('sectionNamesOf', () => {
  const namesOf = (text: string): string[] => sectionNamesOf(outlineOf(text).sections);

  test('Given the same heading under two others, when one of the two is moved, then each keeps its name', () => {
    const [plan, planNotes, build, buildNotes] = namesOf(
      '# Plan\n\n## Notes\n\n# Build\n\n## Notes\n',
    );

    expect(namesOf('# Build\n\n## Notes\n\n# Plan\n\n## Notes\n')).toEqual([
      build,
      buildNotes,
      plan,
      planNotes,
    ]);
  });

  test('Given two headings that read the same side by side, when they are named, then each name is its own', () => {
    const names = namesOf('# Notes\n\n# Notes\n\n### Deep\n\n## Less deep\n');

    expect(new Set(names).size).toBe(4);
  });
});
