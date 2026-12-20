// Whether a link of a Markdown text rendered for reading stays a link: only to a whole URL. A relative
// one — a template's placeholder such as `<link to the trace>` — would be followed as a page of the
// dashboard, which has none of that name; an address emptied (a `javascript:` one) is no URL.
export const isWholeUrl = (href: string | undefined): href is string =>
  href !== undefined && URL.canParse(href);

// The typography of a Markdown text rendered for reading (design/dashboard/07-PROMPTS.md, Preview):
// the reading column, the headings, lists, quotes, code on muted and tables in the tokens. One class
// on the column, its elements reached by Tailwind's descendant variants, so that react-markdown's
// elements need no component of their own.
export const MARKDOWN_TYPOGRAPHY = [
  'max-w-reading text-sm leading-relaxed text-foreground break-words',
  '[&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold',
  '[&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold',
  '[&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold',
  '[&_h4]:mt-4 [&_h4]:mb-1 [&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold',
  '[&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6',
  '[&_li]:my-1 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_blockquote]:text-text-2',
  '[&_code]:rounded-sm [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs',
  '[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3',
  '[&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_a]:underline [&_hr]:my-4 [&_hr]:border-border',
  '[&_table]:my-3 [&_table]:border-collapse [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left',
  '[&_td]:border [&_td]:px-2 [&_td]:py-1 [&_input]:mr-1',
].join(' ');
