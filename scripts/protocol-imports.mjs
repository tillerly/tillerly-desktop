import { join, relative } from 'node:path';

const PROTOCOL_IMPORT = /(['"])@tillerly\/runner\/protocol\/([^'"]+)(['"])/g;

// The contracts' imports of the Runner's protocol (@tillerly/runner/protocol/<path>), read elsewhere: in
// a copy of the protocol beside a published version taken out of its tag (published-contracts.mjs).
// No import.meta here: the end-to-end tests load this file through Playwright, which reads it as
// CommonJS.
//
// A file's imports of the protocol (@tillerly/runner/protocol/<path>) read in a copy of it: relative
// to the file's folder, the copy's folder given from the same base.
export const relinkedProtocolImports = (text, fileFolder, protocolFolder) =>
  text.replace(PROTOCOL_IMPORT, (_match, open, path, close) => {
    const target = relative(fileFolder, join(protocolFolder, path));
    return `${open}${target.startsWith('.') ? target : `./${target}`}${close}`;
  });
