import type { ImportableRepositoryView } from '@tillerly/contracts/projects/projects.types';
import { ScrollArea } from '@tillerly/ui/atoms/scroll-area';
import { isChecked, isPickable } from '../import-selection';
import { ImportableRow } from './ImportableRow';

interface ImportableListProps {
  repositories: readonly ImportableRepositoryView[];
  selected: ReadonlySet<string>;
  onToggle: (slug: string) => void;
}

// The repositories of the code host, the most recently updated first.
export const ImportableList = ({ repositories, selected, onToggle }: ImportableListProps) => (
  <ScrollArea className="h-72 rounded-lg border">
    <div className="flex flex-col gap-0.5 p-1">
      {repositories.map((repository) => (
        <ImportableRow
          key={repository.slug}
          repository={repository}
          checked={isChecked(repository, selected)}
          pickable={isPickable(repository, selected)}
          onToggle={onToggle}
        />
      ))}
    </div>
  </ScrollArea>
);
