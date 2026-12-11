import { useState } from 'react';
import type { EnvironmentChange } from '@runner/runner-app/runner-app.types';
import { changeOf } from './environment';
import type { Edits } from './settings.types';

// The changes typed until Save, kept on screen while the Runner saves them — the variables its
// service then records replace them, so a row never goes and comes back —, and kept too when the
// member did not confirm the save; a value typed leaves the window once, in the save.
export const useEdits = (save: (change: EnvironmentChange) => Promise<boolean>) => {
  const [edits, setEdits] = useState<Edits>(new Map());
  const [saving, setSaving] = useState(false);
  const kept: Readonly<Record<`${boolean}`, (typed: Edits) => Edits>> = {
    true: () => new Map(),
    false: (typed) => typed,
  };
  return {
    edits,
    saving,
    change: setEdits,
    discard: () => setEdits(new Map()),
    // Nothing to save, or a save under way: Save and Discard wait.
    idle: edits.size === 0 || saving,
    send: async () => {
      setSaving(true);
      try {
        setEdits(kept[`${await save(changeOf(edits))}`]);
      } finally {
        setSaving(false);
      }
    },
  };
};
