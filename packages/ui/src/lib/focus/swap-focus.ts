import { SHOWN_CONTROL } from '../form/form';

// The attribute that marks the control swapping itself for what replaces it (Replace, Edit), written
// by SwapButton alone.
export const SWAP_CONTROL_ATTRIBUTE = 'data-swap-control';

// Where the focus goes once a control swapped itself (useSwapFocus): into what replaced it, its first
// control; back, the control that swaps it again, else the first control shown. Null: nothing there
// to hold it.
export const swapFocusTargetOf = (box: ParentNode, swapped: boolean): HTMLElement | null =>
  (swapped ? null : box.querySelector<HTMLElement>(`[${SWAP_CONTROL_ATTRIBUTE}]`)) ??
  box.querySelector<HTMLElement>(SHOWN_CONTROL);
