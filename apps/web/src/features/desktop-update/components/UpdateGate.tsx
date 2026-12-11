import type { ReactNode } from 'react';
import { useUpdateRequired } from '../use-update';
import { UpdateRequiredScreen } from './UpdateRequiredScreen';

// The dashboard, or, once the API answered any read or write 426 UPDATE_REQUIRED (D173), the
// screen that asks for the update in its place — on every page, the frame's and those outside it.
export const UpdateGate = ({ children }: { children: ReactNode }) => {
  const required = useUpdateRequired();
  if (required !== null) {
    return <UpdateRequiredScreen required={required} />;
  }
  return children;
};
