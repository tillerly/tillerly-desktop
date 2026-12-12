// `*` is escaped too, so the wildcards below match a known shape rather than whatever the pattern
// happened to contain.
const escape = (value) => value.replace(/[.+^${}()|[\]\\*]/g, '\\$&');

// The `code` of a node in graph.json, as a matcher of paths: what the documents' check and their
// generator both read a node's files with.
//
/**
 * A `code` entry as a matcher. A trailing slash is a directory prefix, `*` matches within one
 * segment, `**` crosses them. Anything else is a literal path.
 */
export const toRegExp = (pattern) => {
  if (pattern.endsWith('/')) {
    return new RegExp(`^${escape(pattern)}`);
  }
  const body = escape(pattern)
    .replaceAll('\\*\\*/', '(?:.*/)?')
    .replaceAll('\\*\\*', '.*')
    .replaceAll('\\*', '[^/]*');
  return new RegExp(`^${body}$`);
};

/** Every node's matchers, in the graph's order. */
export const matchersOf = (graph) =>
  graph.nodes.map((node) => ({
    id: node.id,
    patterns: (node.code ?? []).map((code) => toRegExp(code)),
  }));

/** The nodes whose `code` claims a path. A file may have more than one. */
export const ownersIn = (matchers, path) =>
  matchers.filter((node) => node.patterns.some((test) => test.test(path))).map((node) => node.id);
