/**
 * How searchable lists match. `ignoreLocation` finds words anywhere in a text
 * instead of favoring the start, and matches keep the list's order. Add each
 * list's `keys`.
 */
export const FUSE_OPTIONS = {
  threshold: 0.3,
  findAllMatches: true,
  shouldSort: false,
  ignoreLocation: true,
};
