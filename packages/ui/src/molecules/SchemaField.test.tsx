import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import { parseWith, type Schema, type SchemaAnswer } from '@tillerly/ui/lib/form/form';
import { useSchemaForm } from '@tillerly/ui/lib/form/use-schema-form';
import { SchemaField } from './SchemaField';

// A schema-checked form through the DOM (D191): a field the schema refuses is said refused, its
// sentence announced and read as its description, the focus on it, nothing sent; fixed, the body sent
// and the refusal forgotten. A field with a legend describes its group; one with neither label nor
// legend is drawn in no frame. The sentence is one of the package's own (the package's tests know
// only its bundle).
// What a screen reader reads after a control's name: the texts its aria-describedby names, in order.
const descriptionOf = (element: HTMLElement): string =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((id) => id !== '')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');

const SENTENCE = 'This browser does not let the page copy here: select the text and copy it.';

const ISSUES = {
  term: { key: 'ui:clipboard.unavailable' },
  actors: { key: 'ui:clipboard.unavailable' },
} satisfies FieldIssues;

interface Term {
  term: string;
}

// A term is refused while it is empty: zod's `safeParse` shape, by hand.
const termSchema: Schema<Term> = {
  safeParse: (body): SchemaAnswer<Term> => {
    const term = (body as Term).term;
    return term === ''
      ? { success: false, error: { issues: [{ path: ['term'] }] } }
      : { success: true, data: { term } };
  },
};

const TermForm = ({ onValid }: { onValid: (body: Term) => void }) => {
  const [term, setTerm] = useState('');
  const form = useSchemaForm(() => parseWith(termSchema, { term }), onValid, ISSUES);
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate>
      <SchemaField form={form} name="term" label="Term" description="One word of the glossary.">
        {(control) => (
          <input
            id={control.id}
            name={control.name}
            aria-invalid={control.invalid}
            aria-describedby={control.describedBy}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        )}
      </SchemaField>
      <button type="submit">Add term</button>
    </form>
  );
};

describe('SchemaField in a schema-checked form', () => {
  test('Given a field the schema refuses, when the form is submitted, then nothing is sent, the field is refused, its sentence announced and read with its description, and it has the focus', () => {
    const onValid = vi.fn();
    render(<TermForm onValid={onValid} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));

    const field = screen.getByRole('textbox', { name: 'Term' });
    expect(onValid).not.toHaveBeenCalled();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    // The sentence right under the control, the description after it, as a FormField drew them.
    expect(screen.getByRole('alert').nextElementSibling?.textContent).toBe(
      'One word of the glossary.',
    );
    expect(screen.getByRole('alert').textContent).toBe(SENTENCE);
    expect(descriptionOf(field)).toBe(`One word of the glossary. ${SENTENCE}`);
    expect(document.activeElement).toBe(field);
  });

  test('Given the field fixed after a refusal, when the form is submitted again, then the body is sent, the sentence gone and the field described by its description alone', () => {
    const onValid = vi.fn();
    render(<TermForm onValid={onValid} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));

    const field = screen.getByRole('textbox', { name: 'Term' });
    fireEvent.change(field, { target: { value: 'Instalment' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));

    expect(onValid).toHaveBeenCalledWith({ term: 'Instalment' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field.getAttribute('aria-invalid')).toBe('false');
    expect(descriptionOf(field)).toBe('One word of the glossary.');
  });
});

// A form whose last body sent the API refused, or which is still on its way: its refusal said under
// the field until it is forgotten; a body on its way has none standing, and its write is never reset.
const RefusedTermForm = ({ seed, onItsWay = false }: { seed: string; onItsWay?: boolean }) => {
  const [term, setTerm] = useState(seed);
  const [refusal, setRefusal] = useState<string | null>(onItsWay ? null : 'The API refused it.');
  const [resets, setResets] = useState(0);
  const form = useSchemaForm(() => parseWith(termSchema, { term }), vi.fn(), ISSUES, {
    isError: refusal !== null,
    reset: () => {
      setRefusal(null);
      setResets((count) => count + 1);
    },
  });
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate>
      <input aria-label="Term" value={term} onChange={(event) => setTerm(event.target.value)} />
      <p>{refusal}</p>
      <output aria-label="Resets">{resets}</output>
      <button type="submit">Add term</button>
    </form>
  );
};

describe('the API’s refusal of the last body sent', () => {
  test('Given a refusal on screen, when a field is edited, then it is forgotten', () => {
    render(<RefusedTermForm seed="env" />);

    fireEvent.input(screen.getByRole('textbox', { name: 'Term' }), { target: { value: 'gcloud' } });

    expect(screen.queryByText('The API refused it.')).toBeNull();
  });

  test('Given a refusal on screen, when the schema refuses the next submit, then it is forgotten, the schema’s refusal alone said', () => {
    render(<RefusedTermForm seed="" />);
    expect(screen.getByText('The API refused it.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));

    expect(screen.queryByText('The API refused it.')).toBeNull();
  });

  test('Given a body on its way, no refusal standing, when a field is edited or the schema refuses a submit, then its write is never reset', () => {
    render(<RefusedTermForm seed="env" onItsWay />);

    fireEvent.input(screen.getByRole('textbox', { name: 'Term' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));

    expect(screen.getByRole('status', { name: 'Resets' }).textContent).toBe('0');
  });
});

interface Actors {
  actors: string[];
}

// Actors are refused while none is chosen: zod's `safeParse` shape, by hand.
const actorsSchema: Schema<Actors> = {
  safeParse: (): SchemaAnswer<Actors> => ({
    success: false,
    error: { issues: [{ path: ['actors'] }] },
  }),
};

// A group of checkboxes drawn as Radix draws one: a button the person reaches, and beside it a hidden
// input, out of the tab order, which alone carries the field's name.
const ActorsForm = () => {
  const form = useSchemaForm(() => parseWith(actorsSchema, {}), vi.fn(), ISSUES);
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate>
      <SchemaField form={form} name="actors" legend="For">
        {(control) => (
          <>
            <button
              type="button"
              role="checkbox"
              aria-checked="false"
              aria-label="Triage"
              aria-invalid={control.invalid}
            />
            <input type="checkbox" name={control.name} aria-hidden="true" tabIndex={-1} />
          </>
        )}
      </SchemaField>
      <button type="submit">Create block</button>
    </form>
  );
};

describe('the focus on a refused group', () => {
  test('Given a group whose controls give their name only to a hidden input, when the form is refused, then the focus is on the first control shown, never on the hidden input', () => {
    render(<ActorsForm />);

    fireEvent.click(screen.getByRole('button', { name: 'Create block' }));

    const triage = screen.getByRole('checkbox', { name: 'Triage' });
    expect(document.activeElement).toBe(triage);
    expect(triage.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('SchemaField’s frames', () => {
  test('Given a legend over a group refused, when it is drawn, then the group is named by its legend and described by the sentence', () => {
    render(
      <SchemaField
        form={{ invalid: new Set(['actors']), issues: ISSUES }}
        name="actors"
        legend="For"
      >
        {(control) => <input type="checkbox" name={control.name} aria-label="Triage" />}
      </SchemaField>,
    );

    expect(descriptionOf(screen.getByRole('group', { name: 'For' }))).toBe(SENTENCE);
  });

  test('Given neither label nor legend, when it is drawn, then the control and its sentence stand in no frame of their own', () => {
    const { container } = render(
      <SchemaField form={{ invalid: new Set(['term']), issues: ISSUES }} name="term">
        {(control) => (
          <textarea
            name={control.name}
            aria-label="Definition"
            aria-describedby={control.describedBy}
          />
        )}
      </SchemaField>,
    );

    expect(Array.from(container.children).map((child) => child.tagName)).toEqual([
      'TEXTAREA',
      'DIV',
    ]);
    expect(descriptionOf(screen.getByRole('textbox', { name: 'Definition' }))).toBe(SENTENCE);
  });
});

interface Pair {
  term: string;
  kind: string;
}

// Both fields refused while empty: zod's `safeParse` shape, by hand.
const pairSchema: Schema<Pair> = {
  safeParse: (body): SchemaAnswer<Pair> => {
    const pair = body as Pair;
    const issues = (['term', 'kind'] as const)
      .filter((field) => pair[field] === '')
      .map((field) => ({ path: [field] }));
    return issues.length > 0
      ? { success: false, error: { issues } }
      : { success: true, data: pair };
  },
};

const PAIR_ISSUES = {
  term: { key: 'ui:clipboard.unavailable' },
  kind: { key: 'ui:clipboard.unavailable' },
} satisfies FieldIssues;

// A term typed and a kind chosen in a controlled select, each refused while empty.
const PairForm = () => {
  const [term, setTerm] = useState('');
  const [kind, setKind] = useState('');
  const form = useSchemaForm(() => parseWith(pairSchema, { term, kind }), vi.fn(), PAIR_ISSUES);
  return (
    <form ref={form.fieldsRef} onSubmit={form.onSubmit} noValidate>
      <SchemaField form={form} name="term" label="Term">
        {(control) => (
          <input
            id={control.id}
            name={control.name}
            aria-invalid={control.invalid}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        )}
      </SchemaField>
      <SchemaField form={form} name="kind" label="Kind">
        {(control) => (
          <select
            id={control.id}
            name={control.name}
            aria-invalid={control.invalid}
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="">Choose one</option>
            <option value="noun">Noun</option>
          </select>
        )}
      </SchemaField>
      <button type="submit">Add term</button>
    </form>
  );
};

describe('a field’s refusal once it changes (D191, D230)', () => {
  test('Given two fields refused, when one is edited, then its refusal is forgotten and the other keeps its own', async () => {
    render(<PairForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));
    const term = screen.getByRole('textbox', { name: 'Term' });
    const kind = screen.getByRole('combobox', { name: 'Kind' });
    expect(term.getAttribute('aria-invalid')).toBe('true');
    expect(kind.getAttribute('aria-invalid')).toBe('true');

    fireEvent.input(term, { target: { value: 'Instalment' } });

    await waitFor(() => expect(term.getAttribute('aria-invalid')).toBe('false'));
    expect(kind.getAttribute('aria-invalid')).toBe('true');
  });

  // jsdom draws after the whole event, so the render in the middle of it is the browser's to show:
  // sign-in.spec.ts reads the value kept there.
  test('Given a controlled select refused, when an option is chosen, then its refusal is forgotten and the choice stays', async () => {
    render(<PairForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));
    const kind = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Kind' });

    fireEvent.change(kind, { target: { value: 'noun' } });

    await waitFor(() => expect(kind.getAttribute('aria-invalid')).toBe('false'));
    expect(kind.value).toBe('noun');
  });

  test('Given a field edited then the form submitted at once, when the edit’s forgetting comes, then the refusal the submit made of that field stays', async () => {
    render(<PairForm />);
    const term = screen.getByRole('textbox', { name: 'Term' });

    // An edit that leaves it empty, then a submit that judges it as it is: refused.
    fireEvent.input(term, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));
    expect(term.getAttribute('aria-invalid')).toBe('true');

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(term.getAttribute('aria-invalid')).toBe('true');
  });
});
