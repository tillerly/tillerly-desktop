import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// The names a sentence of the page puts in for a harness (D105): its name as {{harness}}, and the
// names of its plug-in ({{account}}, {{keyVendor}}, {{apiKeyEnv}}, {{command}}, …). The bundle names
// no harness; this is the one place its names are handed to it.
export const wordsOf = ({ name, guidance }: Pick<HarnessView, 'name' | 'guidance'>) => ({
  ...guidance,
  harness: name,
});
