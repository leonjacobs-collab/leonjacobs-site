/**
 * Which masthead design to show on a given day. Used by the homepage and the CMS.
 *
 * A design counts when it's switched on and the day falls within its dates
 * (both inclusive, either can be left open). Designs with dates beat ones
 * without, and the latest to start wins.
 *
 * @template {{ on?: boolean, from?: string, until?: string }} T
 * @param {T[]} designs
 * @param {string} day  "YYYY-MM-DD"
 * @returns {T | undefined}
 */
export function pickMasthead(designs, day) {
  return designs
    .filter((d) => d.on && (!d.from || d.from <= day) && (!d.until || d.until >= day))
    .sort((a, b) => rank(b) - rank(a) || (b.from || "").localeCompare(a.from || ""))[0];
}

/** @param {{ from?: string, until?: string }} d */
const rank = (d) => (d.from || d.until ? 1 : 0);

/**
 * "YYYY-MM-DD" for a moment in a time zone; the reader's own by default
 * @param {string} [timeZone]
 */
export function today(timeZone) {
  return new Date().toLocaleDateString("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
}
