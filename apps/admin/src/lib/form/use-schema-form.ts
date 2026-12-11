import { useRef, useState, type FormEvent } from 'react';
import { focusFirstInvalid, NOTHING_INVALID, type FormResult } from './form';

// A form checked by the contract's schema before anything is sent: a refused submit says which
// fields beside them and moves the focus to the first one; an accepted one forgets the last refusal
// and hands the body on. The inputs are found under fieldsRef by their name.
export const useSchemaForm = <T, E extends HTMLElement = HTMLElement>(
  parse: () => FormResult<T>,
  onValid: (body: T) => void,
) => {
  const fieldsRef = useRef<E>(null);
  const [invalid, setInvalid] = useState(NOTHING_INVALID);

  // A <form>'s submit, which the browser does not send.
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = parse();
    if (!result.ok) {
      setInvalid(result.invalid);
      focusFirstInvalid(fieldsRef.current, result.invalid);
      return;
    }
    setInvalid(NOTHING_INVALID);
    onValid(result.body);
  };

  return { fieldsRef, invalid, onSubmit };
};
