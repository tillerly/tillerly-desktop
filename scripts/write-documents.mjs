#!/usr/bin/env node
/**
 * Writes what the code and the graph declare into `documents/generated/` (D190): every node's
 * header, "Where it lives" and "Tests", the graph's counts, diagram and table, and the commands.
 * `npm run docs` refuses a generated file behind what it is made from.
 *
 *   node scripts/write-documents.mjs          writes them, and deletes a generated file no longer made
 *   node scripts/write-documents.mjs --list   also lists every file with no row, and why
 *
 * It runs from any directory: paths are resolved from the repository root.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GENERATED, generatedDocuments } from './documents/generated.mjs';
import { generatorInput } from './documents/repository.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const generated = generatedDocuments(generatorInput(root));

mkdirSync(join(root, GENERATED), { recursive: true });
let written = 0;
for (const [path, text] of generated.documents) {
  const target = join(root, path);
  const before = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (before !== text) {
    writeFileSync(target, text);
    written += 1;
  }
}
const made = new Set(generated.documents.keys());
const removed = readdirSync(join(root, GENERATED))
  .map((file) => `${GENERATED}/${file}`)
  .filter((path) => !made.has(path));
for (const path of removed) rmSync(join(root, path));

console.log(
  `${GENERATED}/: ${generated.documents.size} documents, ${written} written, ${removed.length} deleted; ` +
    `${generated.missing.length} files with no row, ${generated.commandProblems.length} commands with no sentence.`,
);
if (process.argv.includes('--list')) {
  for (const each of generated.missing) console.log(`  ${each.path}: ${each.reason}`);
  for (const problem of generated.commandProblems) console.log(`  ${problem}`);
}
