import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { useState } from 'react';
import { toggledActorsOf, type BlockValues } from './prompt-blocks';

// The fields of a block's form, as typed: each its own state, the text as the editor hands it back.
// The form reads them whole, field by field, when it is sent.
export const useBlockFields = (start: BlockValues) => {
  const [name, setName] = useState(start.name);
  const [description, setDescription] = useState(start.description);
  const [actors, setActors] = useState<readonly ActorType[]>(start.actors);
  const [text, setText] = useState(start.text);
  const values = (): BlockValues => ({ name, description, actors, text });
  return {
    // What the editor opens on: it holds the text from then on.
    initialText: start.text,
    name,
    setName,
    description,
    setDescription,
    actors,
    toggleActor: (actor: ActorType) => setActors((chosen) => toggledActorsOf(chosen, actor)),
    setText,
    values,
  };
};

export type BlockFieldsState = ReturnType<typeof useBlockFields>;
