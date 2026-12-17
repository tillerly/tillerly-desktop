// Whether a package.json changed by its dependencies' versions alone, for the documents' check
// (check-documents.mjs --changed): an update says nothing new of what a node describes, unless the
// node names the version it left. A dependency added, removed, or taken from elsewhere than the
// registry is a change like any other.
//
// The fields of a package.json that map a dependency to its version.
const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
];

// A version of the registry, exact or the range npm writes: never an alias, a path or a repository.
const VERSION = /^[~^]?(\d[\w.+-]*)$/;

const isDependencyField = (field) => DEPENDENCY_FIELDS.includes(field);

// What a package.json says beside its versions: every field, a dependency by its name alone.
const apartFromVersions = (manifest) =>
  JSON.stringify(
    Object.entries(manifest).map(([field, value]) => [
      field,
      isDependencyField(field) ? Object.keys(value) : value,
    ]),
  );

// Each dependency whose version moved: what it was, and what it is.
const movedIn = (before, after) =>
  Object.keys(after)
    .filter(isDependencyField)
    .flatMap((field) =>
      Object.keys(after[field])
        .filter((name) => before[field][name] !== after[field][name])
        .map((name) => ({ from: before[field][name], to: after[field][name] })),
    );

/**
 * The versions a change of a package.json left, without their range, when it moved nothing but
 * versions; null when it changed anything else, or is new (`before` null).
 */
export function versionsLeftBy(before, after) {
  if (before === null) return null;
  const [old, now] = [JSON.parse(before), JSON.parse(after)];
  if (apartFromVersions(old) !== apartFromVersions(now)) return null;
  const moved = movedIn(old, now);
  const onlyVersions = moved.every(({ from, to }) => VERSION.test(from) && VERSION.test(to));
  return onlyVersions ? moved.map(({ from }) => VERSION.exec(from)[1]) : null;
}

// A version as a text writes it, whole: 1.6.4 is not in 1.6.40, nor in 11.6.4.
const wholeVersion = (version) =>
  new RegExp(`(?<![\\d.])${version.replace(/[.+]/g, '\\$&')}(?!\\d|\\.\\d)`);

/** Whether a text names one of `versions`. */
export function namesOneOf(text, versions) {
  return versions.some((version) => wholeVersion(version).test(text));
}
