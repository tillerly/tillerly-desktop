import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { FieldIssues } from './field-issues';
import { focusFirstInvalid, NOTHING_INVALID, type FormResult } from './form';

// A form checked by the contract's schema before anything is sent (D191): a refused submit says which
// fields beside them and moves the focus to the first one; an accepted one forgets the last refusal
// and hands the body on. The inputs are found under the element `fieldsRef` is given, by their name;
// `issues` are the form's sentences, which each `SchemaField` reads with the refusal.
export const useSchemaForm = <T, F extends string>(
  parse: () => FormResult<T>,
  onValid: (body: T) => void,
  issues: FieldIssues<F>,
) => {
  const scope = useRef<HTMLElement | null>(null);
  const [invalid, setInvalid] = useState(NOTHING_INVALID);

  // A callback ref: any element holds the fields, a <form> or a <div>.
  const fieldsRef = useCallback((node: HTMLElement | null) => {
    scope.current = node;
  }, []);

  const submit = () => {
    const result = parse();
    if (!result.ok) {
      setInvalid(result.invalid);
      focusFirstInvalid(scope.current, result.invalid);
      return;
    }
    setInvalid(NOTHING_INVALID);
    onValid(result.body);
  };

  // The same, for a <form>: the browser does not send it.
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  return { fieldsRef, invalid, issues, submit, onSubmit };
};
