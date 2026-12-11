/**
 * The contracts' imports of the Runner's protocol (@tillerly/runner/protocol/<path>), read elsewhere: in
 * a copy of the protocol beside a published version taken out of its tag (published-contracts.mjs),
 * or in the package @tillerly/protocol the exported @tillerly/contracts depends on (export-contracts.mjs).
 * No import.meta here: the end-to-end tests load this file through Playwright, which reads it as
 * CommonJS.
 */
import { join, relative } from 'node:path';

const PROTOCOL_IMPORT = /(['"])@tillerly\/runner\/protocol\/([^'"]+)(['"])/g;

// A file's imports of the protocol (@tillerly/runner/protocol/<path>) read in a copy of it: relative
// to the file's folder, the copy's folder given from the same base.
export const relinkedProtocolImports = (text, fileFolder, protocolFolder) =>
  text.replace(PROTOCOL_IMPORT, (_match, open, path, close) => {
    const target = relative(fileFolder, join(protocolFolder, path));
    return `${open}${target.startsWith('.') ? target : `./${target}`}${close}`;
  });

// The package the protocol is published as: what the exported contracts import it by.
export const PROTOCOL_PACKAGE = '@tillerly/protocol';

// A file's imports of the protocol written as imports of its package: @tillerly/protocol/<path>.
export const packagedProtocolImports = (text) =>
  text.replace(
    PROTOCOL_IMPORT,
    (_match, open, path, close) => `${open}${PROTOCOL_PACKAGE}/${path}${close}`,
  );
