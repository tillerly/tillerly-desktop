import { useCallback, useLayoutEffect, useRef, useState, type SubmitEvent } from 'react';
import type { FieldIssues } from './field-issues';
import {
  focusFirstInvalid,
  forgetSettled,
  NO_REFUSAL,
  NOTHING_INVALID,
  type FormResult,
  type LastRefusal,
} from './form';
import { useOneAtATime } from '../once/use-one-at-a-time';

// The events by which a field of the form says it was edited: typed in (`input`), or chosen (`change`).
const EDITED_EVENTS = ['input', 'change'] as const;

// A form checked by the contract's schema before anything is sent (D191): a refused submit says which
// fields beside them and moves the focus to the first one; an accepted one forgets the last refusal
// and hands the body on — one submit at a time, a double press sending one body (useOneAtATime). The
// inputs are found under the element `fieldsRef` is given, by their name;
// `issues` are the form's sentences, which each `SchemaField` reads with the refusal.
//
// `refusal` is the API's refusal of the last body sent — its mutation, given whole: once the schema
// refuses a submit, or a field under `fieldsRef` is edited, a refusal that stands no longer speaks of
// what the form says, and is forgotten (`forgetSettled`); a body still on its way is never reset.
export const useSchemaForm = <T, F extends string>(
  parse: () => FormResult<T>,
  onValid: (body: T) => void,
  issues: FieldIssues<F>,
  refusal: LastRefusal = NO_REFUSAL,
) => {
  const scope = useRef<HTMLElement | null>(null);
  const [invalid, setInvalid] = useState(NOTHING_INVALID);
  // The refusal of the last render, read by the listener the fields' element was given once.
  const lastRefusal = useRef(refusal);
  useLayoutEffect(() => {
    lastRefusal.current = refusal;
  });

  // A callback ref: any element holds the fields, a <form> or a <div>. An edit of any field under it
  // forgets the refusal that stands; the listeners go with the element.
  const fieldsRef = useCallback((node: HTMLElement | null) => {
    scope.current = node;
    if (node === null) return undefined;
    const edited = () => forgetSettled(lastRefusal.current);
    EDITED_EVENTS.forEach((event) => node.addEventListener(event, edited));
    return () => {
      EDITED_EVENTS.forEach((event) => node.removeEventListener(event, edited));
      scope.current = null;
    };
  }, []);

  // A body sent once: a second valid submit in the frames before the request shows is refused. A
  // refused submit sends nothing, and holds nothing back.
  const send = useOneAtATime(onValid);

  const submit = () => {
    const result = parse();
    if (!result.ok) {
      forgetSettled(refusal);
      setInvalid(result.invalid);
      focusFirstInvalid(scope.current, result.invalid);
      return;
    }
    setInvalid(NOTHING_INVALID);
    send(result.body);
  };

  // The same, for a <form>: the browser does not send it.
  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    submit();
  };

  return { fieldsRef, invalid, issues, submit, onSubmit };
};
