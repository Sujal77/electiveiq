// How past grades become a score. Pure, no DOM.
import { GRADES } from './taxonomy.js';
/** 0 to 1 from past grading: half the grade at the class average, half how close an A was to it.
 *  Few semesters on record weaken a good score, since one kind year proves little. A bad score stands as a warning. */
export function pastScore(p) {
  if (!p) return null;
  const v = [p.g ? (GRADES[p.g] - 4) / 6 : null, p.up != null ? 1 - (p.up - 5) / 40 : null].filter(x => x != null).map(x => Math.max(0, Math.min(1, x)));
  if (!v.length) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return m > .5 ? .5 + (m - .5) * (.4 + .2 * Math.min(3, p.n || 1)) : m;
}
