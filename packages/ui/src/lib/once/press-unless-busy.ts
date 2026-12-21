// A press while its request runs does nothing — not even a form's submit, which an Enter in one of its
// fields asks of its default button by a click: the button stays focusable (aria-disabled, never
// disabled), so the keyboard keeps its place, and the press is refused here instead.
export const pressUnlessBusy =
  <E extends { preventDefault: () => void }>(busy: boolean, press: (event: E) => void) =>
  (event: E): void => {
    if (busy) {
      event.preventDefault();
      return;
    }
    press(event);
  };
