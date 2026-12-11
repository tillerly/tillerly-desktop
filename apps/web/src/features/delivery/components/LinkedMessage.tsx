import type { ReactNode } from 'react';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { messagePartsOf, type MessagePart } from '../message-parts';

const PART: Record<MessagePart['kind'], (props: { text: string }) => ReactNode> = {
  text: ({ text }) => text,
  url: ({ text }) => (
    <ExternalLink href={text} className="break-all">
      {text}
    </ExternalLink>
  ),
};

// A message an agent wrote, its URLs clickable.
export const LinkedMessage = ({ message }: { message: string }) => (
  <>
    {messagePartsOf(message).map((part) => {
      const Part = PART[part.kind];
      return <Part key={part.at} text={part.text} />;
    })}
  </>
);
