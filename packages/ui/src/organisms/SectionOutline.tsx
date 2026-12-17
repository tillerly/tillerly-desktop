import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  GripVerticalIcon,
  PencilIcon,
  PlusIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import {
  canMoveDown,
  canMoveUp,
  dropEditOf,
  DROPPED_TEXT,
  insertSection,
  moveSectionDown,
  moveSectionUp,
  OUTLINE_INDENT,
  outlineKeyActionOf,
  outlineOf,
  sectionNamesOf,
  type Outline,
  type OutlineEdit,
  type OutlineSection,
} from './section-outline';

// The outline of a Markdown text (design/dashboard/07-PROMPTS.md, Blocks): its sections moved,
// folded or inserted as ranges of text, each move one undo step, never a rewrite.
//
// The words of the outline, the feature's.
export interface OutlineWords {
  // The list, for a screen reader.
  label: string;
  // The fixed first row: the text before the first heading.
  preamble: string;
  // Under the outline, once: what does not move here.
  smallerMoves: string;
  insertHere: string;
  moveUp: (title: string) => string;
  moveDown: (title: string) => string;
  fold: (title: string) => string;
  edit: (title: string) => string;
  lines: (count: number) => string;
  // The heading of a section inserted, as written: "## New section".
  newSection: string;
}

interface SectionOutlineProps {
  text: string;
  // A version, an archived prompt: the outline shown with no handle, no move, no insertion.
  readOnly: boolean;
  words: OutlineWords;
  // A move or an insertion, for the editor to apply in one transaction; the section it concerns.
  onEdit: (edit: OutlineEdit, title: string) => void;
  // Edit in Markdown, at the section's heading.
  onOpen: (from: number) => void;
  // The section whose row took the focus: what an insertion from outside goes after.
  onChoose: (section: OutlineSection, index: number) => void;
}

// A drop's plain text: a text dragged from elsewhere carries one; a section dragged in the outline
// carries none the outline reads.
const droppedOf = (event: DragEvent<HTMLElement>): string =>
  event.dataTransfer.getData(DROPPED_TEXT);

interface RowProps {
  section: OutlineSection;
  outline: Outline;
  text: string;
  readOnly: boolean;
  words: OutlineWords;
  folded: boolean;
  onFold: (folded: boolean) => void;
  onEdit: (edit: OutlineEdit | null) => void;
  onOpen: (from: number) => void;
  onFocusRow: (step: -1 | 1) => void;
  // The section dragged from its handle; a section, or a text from elsewhere, dropped on this one.
  onDragFrom: () => void;
  onDropOn: (dropped: string) => void;
  onChoose: () => void;
}

// The row's keys: ↑ ↓ between rows, ⌥↑ ⌥↓ move the section, → ← unfold and fold it.
const keyHandlerOf =
  ({ section, outline, text, readOnly, onFold, onEdit, onFocusRow }: RowProps) =>
  (event: KeyboardEvent<HTMLButtonElement>) => {
    const action = outlineKeyActionOf(event.key, event.altKey);
    if (action === null) {
      return;
    }
    event.preventDefault();
    const handlers: Record<NonNullable<typeof action>, () => void> = {
      previous: () => onFocusRow(-1),
      next: () => onFocusRow(1),
      moveUp: () => !readOnly && onEdit(moveSectionUp(text, outline, section)),
      moveDown: () => !readOnly && onEdit(moveSectionDown(text, outline, section)),
      unfold: () => onFold(false),
      fold: () => onFold(true),
    };
    handlers[action]();
  };

// One section: its handle, its fold, its heading as written, its line count and its moves; unfolded,
// its text under it.
const SectionRow = (props: RowProps) => {
  const { section, outline, text, readOnly, words, folded, onFold, onEdit, onOpen } = props;
  // Dragged by the pointer, the keyboard's way being Move up and Move down (an alternative to
  // dragging is always provided); a read-only text is not dragged.
  const dragStart = (event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.effectAllowed = 'move';
    props.onDragFrom();
  };
  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    props.onDropOn(droppedOf(event));
  };
  return (
    <li className="flex flex-col">
      <div
        className={cn(
          'group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-secondary focus-within:bg-secondary',
          OUTLINE_INDENT[section.level],
        )}
        draggable={!readOnly}
        onDragStart={dragStart}
        onDragOver={(event) => event.preventDefault()}
        onDrop={drop}
      >
        <GripVerticalIcon
          aria-hidden
          className={cn('size-4 shrink-0 text-text-3', readOnly && 'invisible')}
        />
        <Button
          variant="ghost"
          size="icon-xs"
          aria-expanded={!folded}
          aria-label={words.fold(section.title)}
          onClick={() => onFold(!folded)}
        >
          <ChevronRightIcon className={cn('transition-transform', !folded && 'rotate-90')} />
        </Button>
        <button
          type="button"
          data-section-from={section.from}
          className="flex min-w-0 flex-1 items-baseline gap-2 rounded-sm text-left text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => onOpen(section.from)}
          onFocus={props.onChoose}
          onKeyDown={keyHandlerOf(props)}
        >
          <span aria-hidden className="font-mono text-text-3">
            {'#'.repeat(section.level)}
          </span>
          <span className="truncate font-medium">{section.title}</span>
          <span className="ml-auto shrink-0 font-mono text-xs text-text-3">
            {words.lines(section.lines)}
          </span>
        </button>
        <RowMoves
          section={section}
          outline={outline}
          text={text}
          readOnly={readOnly}
          words={words}
          onEdit={onEdit}
          onOpen={onOpen}
        />
      </div>
      <SectionText text={text} section={section} folded={folded} />
    </li>
  );
};

// Move up, Move down and Edit in Markdown, on hover and focus; none on a read-only text.
const RowMoves = ({
  section,
  outline,
  text,
  readOnly,
  words,
  onEdit,
  onOpen,
}: Pick<RowProps, 'section' | 'outline' | 'text' | 'readOnly' | 'words' | 'onEdit' | 'onOpen'>) => {
  if (readOnly) {
    return null;
  }
  return (
    <span className="flex shrink-0 items-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={words.moveUp(section.title)}
        disabled={!canMoveUp(outline, section)}
        onClick={() => onEdit(moveSectionUp(text, outline, section))}
      >
        <ArrowUpIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={words.moveDown(section.title)}
        disabled={!canMoveDown(outline, section)}
        onClick={() => onEdit(moveSectionDown(text, outline, section))}
      >
        <ArrowDownIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={words.edit(section.title)}
        onClick={() => onOpen(section.from)}
      >
        <PencilIcon />
      </Button>
    </span>
  );
};

// A section unfolded: its text, read-only, as written.
const SectionText = ({
  text,
  section,
  folded,
}: {
  text: string;
  section: OutlineSection;
  folded: boolean;
}) => {
  if (folded) {
    return null;
  }
  return (
    <pre className="my-1 ml-10 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
      {text.slice(section.from, section.to)}
    </pre>
  );
};

// A thin line between two rows, shown on hover and focus: a new section there, or what is dropped on
// it.
const InsertHere = ({
  label,
  readOnly,
  onInsert,
  onDropText,
}: {
  label: string;
  readOnly: boolean;
  onInsert: () => void;
  onDropText: (dropped: string) => void;
}) => {
  if (readOnly) {
    return null;
  }
  return (
    <li
      className="group/insert flex h-3 items-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onDropText(droppedOf(event));
      }}
    >
      <button
        type="button"
        className="flex w-full items-center gap-2 text-xs text-text-3 opacity-0 group-hover/insert:opacity-100 focus-visible:opacity-100 focus-visible:outline-none"
        onClick={onInsert}
      >
        <span className="h-px flex-1 bg-border" />
        <PlusIcon className="size-3" />
        {label}
        <span className="h-px flex-1 bg-border" />
      </button>
    </li>
  );
};

// The fixed first row: the text before the first heading, never moved.
const Preamble = ({ outline, label }: { outline: Outline; label: string }) => {
  if (outline.preamble === null) {
    return null;
  }
  return <li className="px-1 py-1 pl-6 text-sm text-text-3">{label}</li>;
};

// Blocks (design/dashboard/07-PROMPTS.md): the outline of a Markdown text, each section moved, folded
// or inserted as a range of text — never rewritten. Its moves go to the editor as changes, so that
// one is one undo step; the focus stays on the row moved.
export const SectionOutline = ({
  text,
  readOnly,
  words,
  onEdit,
  onOpen,
  onChoose,
}: SectionOutlineProps) => {
  const outline = outlineOf(text);
  const list = useRef<HTMLOListElement>(null);
  // The sections open, by what names them: their positions move with every change above them.
  const names = sectionNamesOf(outline.sections);
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const [dragged, setDragged] = useState<OutlineSection | null>(null);
  // Where the section moved starts once moved: its row takes the focus again.
  const [focusAt, setFocusAt] = useState<number | null>(null);
  useEffect(() => {
    if (focusAt === null) {
      return;
    }
    list.current?.querySelector<HTMLElement>(`[data-section-from="${focusAt}"]`)?.focus();
    setFocusAt(null);
  }, [focusAt, text]);
  const edit = (change: OutlineEdit | null, title: string) => {
    if (change === null) {
      return;
    }
    onEdit(change, title);
    setFocusAt(change.startsAt);
  };
  // A drop at a line start: the section dragged, or a text from elsewhere; a read-only text takes
  // neither.
  const dropAt = (at: number, dropped: string) => {
    const moved = dragged;
    setDragged(null);
    if (!readOnly) {
      edit(dropEditOf(text, moved, at, dropped), moved?.title ?? '');
    }
  };
  // ↑ ↓ stop at the first and the last row.
  const focusRow = (index: number) => {
    const row = outline.sections.at(Math.max(0, Math.min(outline.sections.length - 1, index)));
    list.current?.querySelector<HTMLElement>(`[data-section-from="${String(row?.from)}"]`)?.focus();
  };
  const fold = (name: string, folded: boolean) => {
    const next = new Set(unfolded);
    if (folded) {
      next.delete(name);
    } else {
      next.add(name);
    }
    setUnfolded(next);
  };
  return (
    <div className="flex flex-col gap-3">
      <ol ref={list} aria-label={words.label} className="flex flex-col">
        <Preamble outline={outline} label={words.preamble} />
        {outline.sections.map((section, index) => (
          <SectionWithInsert
            key={`${section.from}-${section.title}`}
            section={section}
            outline={outline}
            text={text}
            readOnly={readOnly}
            words={words}
            folded={!unfolded.has(names[index])}
            onFold={(folded) => fold(names[index], folded)}
            onEdit={(change) => edit(change, section.title)}
            onOpen={onOpen}
            onFocusRow={(step) => focusRow(index + step)}
            onDragFrom={() => setDragged(section)}
            onDropOn={(dropped) => dropAt(section.from, dropped)}
            onChoose={() => onChoose(section, index)}
            onInsert={() => edit(insertSection(text, section.from, words.newSection), '')}
          />
        ))}
        <InsertHere
          label={words.insertHere}
          readOnly={readOnly}
          onInsert={() => edit(insertSection(text, text.length, words.newSection), '')}
          onDropText={(dropped) => dropAt(text.length, dropped)}
        />
      </ol>
      <p className="text-xs text-text-3">{words.smallerMoves}</p>
    </div>
  );
};

// A row, after the line that inserts a section before it — or what is dropped on it.
const SectionWithInsert = (props: RowProps & { onInsert: () => void }) => (
  <>
    <InsertHere
      label={props.words.insertHere}
      readOnly={props.readOnly}
      onInsert={props.onInsert}
      onDropText={props.onDropOn}
    />
    <SectionRow
      section={props.section}
      outline={props.outline}
      text={props.text}
      readOnly={props.readOnly}
      words={props.words}
      folded={props.folded}
      onFold={props.onFold}
      onEdit={props.onEdit}
      onOpen={props.onOpen}
      onFocusRow={props.onFocusRow}
      onDragFrom={props.onDragFrom}
      onDropOn={props.onDropOn}
      onChoose={props.onChoose}
    />
  </>
);
