import { BotIcon } from 'lucide-react';
import { StatusGlyph, type GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// The Runner as the sidebar draws it: a bot, the machine where the member's agents work,
// sized as the navigation's icons are; its state's glyph on its lower corner when there is one, on the
// sidebar's colour so that it reads apart from the bot, and seen with the sidebar collapsed too.
export const RunnerMark = ({ badge }: { badge: GlyphState | null }) => (
  <span className="relative inline-flex shrink-0">
    <BotIcon aria-hidden="true" />
    {badge !== null && (
      <span className="absolute -right-1 -bottom-1 flex rounded-xs bg-sidebar p-px">
        <StatusGlyph state={badge} />
      </span>
    )}
  </span>
);
