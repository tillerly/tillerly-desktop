import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@tillerly/ui/atoms/table';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { cn } from '@tillerly/ui/lib/utils';
import { viewOf, type KindProps, type KindViews } from '@/lib/kind-views';
import {
  HEADING_CLASS,
  HEADING_TAG,
  INLINE_CODE_CLASS,
  LIST_MARKER,
  LIST_TAG,
  listKindOf,
} from '../markdown-look';
import {
  parseMarkdown,
  type InlineNode,
  type MarkdownBlock,
  type ParagraphLine,
  type TableRowNode,
} from '../markdown';

// --- Inline --------------------------------------------------------------------------------------

const Inline = ({ nodes }: { nodes: InlineNode[] }) => (
  <>
    {nodes.map((node) => (
      <InlineView key={node.id} node={node} />
    ))}
  </>
);

const INLINE_VIEWS: KindViews<InlineNode> = {
  text: ({ node }) => <>{node.text}</>,
  code: ({ node }) => <code className={INLINE_CODE_CLASS}>{node.text}</code>,
  strong: ({ node }) => (
    <strong>
      <Inline nodes={node.children} />
    </strong>
  ),
  em: ({ node }) => <em>{node.text}</em>,
  link: ({ node }) => <ExternalLink href={node.href}>{node.text}</ExternalLink>,
  url: ({ node }) => (
    <ExternalLink href={node.href} className="break-all">
      {node.href}
    </ExternalLink>
  ),
};

const InlineView = ({ node }: { node: InlineNode }) => {
  const View = viewOf(INLINE_VIEWS, node);
  return <View node={node} />;
};

// --- Blocks --------------------------------------------------------------------------------------

const CodeBlock = ({ node }: KindProps<MarkdownBlock, 'code'>) => (
  <pre className="my-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
    {node.text}
  </pre>
);

const HeadingBlock = ({ node }: KindProps<MarkdownBlock, 'heading'>) => {
  const Heading = HEADING_TAG[node.level];
  return (
    <Heading className={HEADING_CLASS[node.level]}>
      <Inline nodes={node.content} />
    </Heading>
  );
};

const TableHeadRow = ({ row }: { row: TableRowNode | null }) => {
  if (row === null) {
    return null;
  }
  return (
    <TableHeader>
      <TableRow>
        {row.cells.map((cell) => (
          <TableHead key={cell.id}>
            <Inline nodes={cell.content} />
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
};

const TableBlock = ({ node }: KindProps<MarkdownBlock, 'table'>) => (
  <div className="my-3 rounded-lg border">
    <Table>
      <TableHeadRow row={node.head} />
      <TableBody>
        {node.rows.map((row) => (
          <TableRow key={row.id}>
            {row.cells.map((cell) => (
              <TableCell key={cell.id} className="whitespace-normal">
                <Inline nodes={cell.content} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);

const ListBlock = ({ node }: KindProps<MarkdownBlock, 'list'>) => {
  const kind = listKindOf(node);
  const List = LIST_TAG[kind];
  return (
    <List className={cn('my-2 ml-5 flex flex-col gap-1', LIST_MARKER[kind])}>
      {node.items.map((item) => (
        <li key={item.id}>
          <Inline nodes={item.content} />
        </li>
      ))}
    </List>
  );
};

const LineBreak = ({ shown }: { shown: boolean }) => {
  if (!shown) {
    return null;
  }
  return <br />;
};

const Line = ({ line }: { line: ParagraphLine }) => (
  <>
    <LineBreak shown={line.breakBefore} />
    <Inline nodes={line.content} />
  </>
);

const ParagraphBlock = ({ node }: KindProps<MarkdownBlock, 'paragraph'>) => (
  <p className="leading-relaxed not-first:mt-2">
    {node.lines.map((line) => (
      <Line key={line.id} line={line} />
    ))}
  </p>
);

const BLOCK_VIEWS: KindViews<MarkdownBlock> = {
  code: CodeBlock,
  heading: HeadingBlock,
  table: TableBlock,
  list: ListBlock,
  paragraph: ParagraphBlock,
};

const BlockView = ({ node }: { node: MarkdownBlock }) => {
  const View = viewOf(BLOCK_VIEWS, node);
  return <View node={node} />;
};

// The planner's answers and the drafts, as Markdown: React elements only, never raw HTML.
export const Markdown = ({ text }: { text: string }) => (
  <div className="min-w-0 text-sm">
    {parseMarkdown(text).map((block) => (
      <BlockView key={block.id} node={block} />
    ))}
  </div>
);
