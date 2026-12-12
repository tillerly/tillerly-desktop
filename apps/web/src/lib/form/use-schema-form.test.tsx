import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { z } from 'zod';
import { describe, expect, test, vi } from 'vitest';
import { parseWith } from './form';
import { useSchemaForm } from './use-schema-form';

// `useSchemaForm` through the DOM: a field the schema refuses said and focused, nothing sent;
// fixed, the body sent and the refusal forgotten.
const termSchema = z.object({ term: z.string().trim().min(1), definition: z.string().min(1) });

// A form of two inputs named after the body's fields, and the fields it says are refused.
const TermForm = ({ onValid }: { onValid: (body: z.infer<typeof termSchema>) => void }) => {
  const [term, setTerm] = useState('');
  const { fieldsRef, invalid, onSubmit } = useSchemaForm<
    z.infer<typeof termSchema>,
    HTMLFormElement
  >(() => parseWith(termSchema, { term, definition: 'One of the payments of an order.' }), onValid);
  return (
    <form ref={fieldsRef} onSubmit={onSubmit} noValidate>
      <input aria-label="Definition" name="definition" />
      <input aria-label="Term" name="term" value={term} onChange={(e) => setTerm(e.target.value)} />
      <output aria-label="Refused">{[...invalid].join(',')}</output>
      <button type="submit">Add term</button>
    </form>
  );
};

describe('useSchemaForm', () => {
  test('Given a field the schema refuses, when the form is submitted, then nothing is sent, the field is said refused and takes the focus', async () => {
    const onValid = vi.fn();
    render(<TermForm onValid={onValid} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add term' }));

    expect(onValid).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Refused').textContent).toBe('term');
    expect(document.activeElement).toBe(screen.getByLabelText('Term'));
  });

  test('Given the field fixed after a refusal, when the form is submitted again, then the body is sent and the refusal forgotten', async () => {
    const onValid = vi.fn();
    render(<TermForm onValid={onValid} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add term' }));

    await userEvent.type(screen.getByLabelText('Term'), ' Instalment ');
    await userEvent.click(screen.getByRole('button', { name: 'Add term' }));

    expect(onValid).toHaveBeenCalledWith({
      term: 'Instalment',
      definition: 'One of the payments of an order.',
    });
    expect(screen.getByLabelText('Refused').textContent).toBe('');
  });
});
