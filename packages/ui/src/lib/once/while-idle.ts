// A change asked of a control while its write runs is ignored: the control stays focusable (aria-busy,
// never disabled), and what it would change waits for the write to end (D230). For a choice — a
// switch's state, a segment's value, a select's option —, as pressUnlessBusy is for a press.
export const whileIdle =
  <A>(busy: boolean, change: (arg: A) => void) =>
  (arg: A): void => {
    if (busy) return;
    change(arg);
  };
