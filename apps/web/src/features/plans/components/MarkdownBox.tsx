import { Markdown } from './Markdown';

// A Markdown text in a bordered box: a draft's body, the plan's summary.
export const MarkdownBox = ({ text }: { text: string }) => (
  <div className="rounded-lg border p-3">
    <Markdown text={text} />
  </div>
);
