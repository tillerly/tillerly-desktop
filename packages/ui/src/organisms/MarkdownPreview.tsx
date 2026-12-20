import type { ComponentProps } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@tillerly/ui/lib/utils';
import { isWholeUrl, MARKDOWN_TYPOGRAPHY } from './markdown-preview';

// GitHub's Markdown: tables, task lists, strikethrough, autolinks.
const REMARK_PLUGINS = [remarkGfm];

interface MarkdownPreviewProps {
  text: string;
  // What an image says in its place: the preview never fetches a URL the text names.
  imageLabel: (alt: string, url: string) => string;
  className?: string;
}

// An image, as words: its description and its address, never loaded.
const imageAsWords =
  (imageLabel: MarkdownPreviewProps['imageLabel']) =>
  ({ alt, src }: ComponentProps<'img'>) => (
    <span className="rounded-sm bg-muted px-1 text-xs text-text-2">
      {imageLabel(alt ?? '', typeof src === 'string' ? src : '')}
    </span>
  );

// A link: kept to a whole URL; to any other address, its words alone (isWholeUrl).
const linkOrWords = ({ href, title, children }: ComponentProps<'a'>) => {
  if (!isWholeUrl(href)) {
    return <span>{children}</span>;
  }
  return (
    <a href={href} title={title}>
      {children}
    </a>
  );
};

// A Markdown text rendered for reading, read-only (design/dashboard/07-PROMPTS.md, Preview):
// react-markdown with GitHub's Markdown and no HTML interpreted — no rehype-raw, so a bare tag such as
// `<error>` or `<script>` reads as text, which is how the agent reads it too; never `skipHtml`, which
// would drop those words. A `javascript:` link comes out empty (react-markdown's default URLs), and a
// link to no whole URL is its words alone.
export const MarkdownPreview = ({ text, imageLabel, className }: MarkdownPreviewProps) => {
  const components: Components = { img: imageAsWords(imageLabel), a: linkOrWords };
  return (
    <div className={cn(MARKDOWN_TYPOGRAPHY, className)}>
      <Markdown remarkPlugins={REMARK_PLUGINS} components={components}>
        {text}
      </Markdown>
    </div>
  );
};
