import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useEdits, useKeyedEdits, withField } from './use-edits';

// A form's values field by field: `useEdits` (a field changed, the others theirs; reset to its start;
// a save that keeps what was typed since it was sent), `useKeyedEdits` (each record its own edits, another chosen starting with none, a reset of
// a record left never touching the one chosen since) and `withField` (a copy with one field
// written, the values given unchanged).
interface TermValues {
  term: string;
  definition: string;
}

const EMPTY: TermValues = { term: '', definition: '' };

describe('useEdits', () => {
  test('Given a field changed, when the form reads its values, then that field has the new value and the others theirs', () => {
    const { result } = renderHook(() => useEdits(EMPTY));

    act(() => result.current.edit('term')('Instalment'));

    expect(result.current.edits).toEqual({ term: 'Instalment', definition: '' });
  });

  test('Given fields changed, when the form is reset after a save, then it is back at its start', () => {
    const { result } = renderHook(() => useEdits<Partial<TermValues>>({}));

    act(() => result.current.edit('definition')('One of the payments of an order.'));
    act(() => result.current.reset());

    expect(result.current.edits).toEqual({});
  });
});

describe('useEdits and useKeyedEdits: what follows a save', () => {
  test('Given a field changed after the edits were sent, when the save ends, then that field keeps what was typed and the one sent follows what is read again', () => {
    const { result } = renderHook(() => useKeyedEdits<TermValues>('term-1'));
    act(() => result.current.edit('term')('Instalment'));
    act(() => result.current.edit('definition')('One payment.'));
    const sent = result.current.edits;

    act(() => result.current.edit('definition')('One of the payments of an order.'));
    act(() => result.current.saved(sent));

    expect(result.current.edits).toEqual({ definition: 'One of the payments of an order.' });
  });

  test('Given a field that holds an object, when another is changed after it was sent, then the object sent is not taken for a change', () => {
    const { result } = renderHook(() =>
      useEdits<Partial<{ epic: { key: string | null }; title: string }>>({}),
    );
    act(() => result.current.edit('epic')({ key: 'PAY-1' }));
    const sent = result.current.edits;

    act(() => result.current.edit('title')('Export'));
    act(() => result.current.saved(sent));

    expect(result.current.edits).toEqual({ title: 'Export' });
  });

  test('Given a form with a start of its own, when a save ends, then what was sent is back at the start', () => {
    const { result } = renderHook(() => useEdits(EMPTY));
    act(() => result.current.edit('term')('Instalment'));
    const sent = result.current.edits;
    act(() => result.current.edit('definition')('The next one.'));

    act(() => result.current.saved(sent));

    expect(result.current.edits).toEqual({ term: '', definition: 'The next one.' });
  });

  test('Given a save of one record that ends once another is chosen, when it is told, then the other’s edits stay', () => {
    const { result, rerender } = renderHook(({ key }) => useKeyedEdits<TermValues>(key), {
      initialProps: { key: 'term-1' as string | null },
    });
    const savedFirst = result.current.saved;
    rerender({ key: 'term-2' });
    act(() => result.current.edit('term')('Instalment'));

    act(() => savedFirst({ term: 'Instalment' }));

    expect(result.current.edits).toEqual({ term: 'Instalment' });
  });
});

describe('useKeyedEdits', () => {
  test("Given a field edited for one record, when another is chosen, then its form starts with no edit, and the first one's are gone when it comes back", () => {
    const { result, rerender } = renderHook(({ key }) => useKeyedEdits<TermValues>(key), {
      initialProps: { key: 'term-1' as string | null },
    });

    act(() => result.current.edit('term')('Instalment'));
    expect(result.current.edits).toEqual({ term: 'Instalment' });

    rerender({ key: 'term-2' });
    expect(result.current.edits).toEqual({});
    rerender({ key: 'term-1' });
    expect(result.current.edits).toEqual({});
  });

  test('Given edits, when they are reset, then none is left', () => {
    const { result } = renderHook(() => useKeyedEdits<TermValues>('term-1'));

    act(() => result.current.edit('definition')('One of the payments of an order.'));
    act(() => result.current.reset());

    expect(result.current.edits).toEqual({});
  });
});

describe('useKeyedEdits: a reset of a record left', () => {
  test("Given a save of one record that ends once another is chosen, when its reset runs, then the other's edits stay", () => {
    const { result, rerender } = renderHook(({ key }) => useKeyedEdits<TermValues>(key), {
      initialProps: { key: 'term-1' as string | null },
    });
    const resetOfFirst = result.current.reset;

    rerender({ key: 'term-2' });
    act(() => result.current.edit('term')('Instalment'));
    act(() => resetOfFirst());

    expect(result.current.edits).toEqual({ term: 'Instalment' });
  });
});

describe('withField', () => {
  test('Given values, when one field is written, then a copy holds it and the values given are unchanged', () => {
    const next = withField(EMPTY, 'term', 'Instalment');

    expect(next).toEqual({ term: 'Instalment', definition: '' });
    expect(EMPTY).toEqual({ term: '', definition: '' });
  });
});
