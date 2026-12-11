import { ChevronRightIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@tillerly/ui/atoms/collapsible';
import { cn } from '@tillerly/ui/lib/utils';

interface SectionProps {
  title: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

// A part of a page shown on demand: settings, the prompt, the permissions...
export const Section = ({ title, defaultOpen = false, className, children }: SectionProps) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn('flex flex-col gap-3', className)}
    >
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-2 w-fit">
          <ChevronRightIcon
            data-icon="inline-start"
            className={cn('transition-transform', open && 'rotate-90')}
          />
          {title}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">{children}</CollapsibleContent>
    </Collapsible>
  );
};
