import type { ConnectorsKey } from '../labels';
import { RichText } from './RichText';

// How to get what a built-in connector needs; a custom one has no help.
export const ConnectorHelp = ({ help }: { help: ConnectorsKey | undefined }) => {
  if (help === undefined) {
    return null;
  }
  return (
    // A long address in the help (Buildkite's API URL) wraps inside the detail pane, not past it. A
    // block, not a paragraph: a help may hold a list of steps (GitLab's, D166).
    <div className="text-sm break-words text-muted-foreground">
      <RichText i18nKey={help} />
    </div>
  );
};
