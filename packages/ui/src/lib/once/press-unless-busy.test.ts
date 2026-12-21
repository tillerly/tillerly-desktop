import { describe, expect, test, vi } from 'vitest';
import { pressUnlessBusy } from './press-unless-busy';

// A press while busy does nothing, not even its default (a form's submit); idle, the press runs.

const pressEvent = () => ({ preventDefault: vi.fn() });

describe('pressUnlessBusy (D230)', () => {
  test('Given a busy control, when it is pressed, then the press does nothing and its default is prevented', () => {
    const press = vi.fn();
    const event = pressEvent();

    pressUnlessBusy(true, press)(event);

    expect(press).not.toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();
  });

  test('Given an idle control, when it is pressed, then the press runs and its default is left alone', () => {
    const press = vi.fn();
    const event = pressEvent();

    pressUnlessBusy(false, press)(event);

    expect(press).toHaveBeenCalledWith(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});
