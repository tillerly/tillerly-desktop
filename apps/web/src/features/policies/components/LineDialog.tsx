import { PlusIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';

interface LineDialogProps {
  // What opens it: a section's Allow, with its plus; a refused line's Allow, plain.
  label: string;
  prominent: boolean;
  title: string;
  description: string;
  // The form, started again each time the dialog opens, and what closes it once saved.
  children: (onSaved: () => void) => ReactNode;
}

// A dialog that adds a line to the Policy: its trigger, its title and its form, which starts again
// each time it opens.
export const LineDialog = ({ label, prominent, title, description, children }: LineDialogProps) => {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild onClick={() => setOpened((count) => count + 1)}>
        <Button variant="outline" size="sm" aria-label={prominent ? undefined : title}>
          {prominent && <PlusIcon data-icon="inline-start" />}
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-dvh overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div key={opened}>{children(() => setOpen(false))}</div>
      </DialogContent>
    </Dialog>
  );
};
