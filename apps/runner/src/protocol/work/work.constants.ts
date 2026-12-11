// A branch named as git names one: segments of letters, digits, `_` and `-` joined by a single `/`
// or `.` — never a leading `-` or `.`, a `..`, a space or a backtick, nor a part ending in `.lock`.
export const BRANCH_NAME =
  /^(?!.*\.lock(?:\/|$))[A-Za-z0-9_][A-Za-z0-9_-]*(?:[./][A-Za-z0-9_-]+)*$/;
