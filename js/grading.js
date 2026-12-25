// Grade curves: course average, cutoffs and what they mean. Pure functions, no DOM.
import { GRADES } from './taxonomy.js';
export const CUTS = ['A', 'A-', 'B', 'B-', 'C', 'C-', 'D'];
export const HEADER = 'code | title | semester | average | out of | ' + CUTS.join(' | ') + ' | source';

/** Checks a record. Returns a problem in plain words, or null. */
export function problem(r) {
  if (!/^[A-Z]{2,5} [A-Z]\d{3}[A-Z]?$/.test(r.no || '')) return 'The course code should look like CS F211';
  if (!(r.max > 0)) return 'Add the total marks';
  if (!(r.avg >= 0 && r.avg <= r.max)) return 'The average should be between 0 and the total';
  if (!(r.cuts?.A > 0)) return 'Add the A cutoff';
  let last = r.max;
  for (const g of CUTS) { const v = r.cuts[g]; if (v == null) continue; if (!(v >= 0) || v > last) return `The ${g} cutoff should be no higher than the one above it`; last = v; }
  if (!r.source) return 'Say where the numbers come from';
  return null;
}
export function parseGrading(text) {
  const records = [], errors = [];
  String(text).split('\n').forEach((l, i) => {
    if (!l.trim() || /^(#|code\b)/i.test(l.trim())) return;
    const f = l.split(/\||\t/).map(x => x.trim()), n = x => (x === '' || x == null || x === '-' ? null : +x);
    const r = { no: (f[0] || '').toUpperCase(), title: f[1] || '', sem: f[2] || '', avg: n(f[3]), max: n(f[4]), cuts: {}, source: f[12] || '' };
    CUTS.forEach((g, k) => { const v = n(f[5 + k]); if (v != null) r.cuts[g] = v; });
    const p = f.length < 13 ? 'needs 13 columns' : problem(r); if (p) errors.push(`Line ${i + 1}: ${p}`); else records.push(r);
  });
  return { records, errors };
}
export const toRow = r => [r.no, r.title, r.sem, r.avg, r.max, ...CUTS.map(g => r.cuts[g] ?? ''), r.source].join('|');
/** The grade a mark earns, or null when it is below every known cutoff. */
export const gradeFor = (r, mark) => CUTS.find(g => r.cuts[g] != null && mark >= r.cuts[g]) || null;
/** What to show for a mark: its grade, or 'Below C' when only cutoffs down to C are known. */
export const label = (r, mark) => gradeFor(r, mark) || 'Below ' + CUTS.filter(g => r.cuts[g] != null).pop();
export function nextGrade(r, mark) { const up = CUTS.filter(g => r.cuts[g] != null && r.cuts[g] > mark).pop(); return up ? { grade: up, need: +(r.cuts[up] - mark).toFixed(2) } : null; }
/** 0 to 1 from past grading: half the grade at the class average, half how close an A was to it.
 *  Few semesters on record weaken a good score, since one kind year proves little. A bad score stands as a warning. */
export function pastScore(p) {
  if (!p) return null;
  const v = [p.g ? (GRADES[p.g] - 4) / 6 : null, p.up != null ? 1 - (p.up - 5) / 40 : null].filter(x => x != null).map(x => Math.max(0, Math.min(1, x)));
  if (!v.length) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return m > .5 ? .5 + (m - .5) * (.4 + .2 * Math.min(3, p.n || 1)) : m;
}
/** 0 to 1 for the recommendation engine: the grade an average student got, averaged over semesters. */
export function curveScore(records) {
  const v = (records || []).map(r => GRADES[gradeFor(r, r.avg)]).filter(x => x != null);
  return v.length ? Math.max(0, Math.min(1, (v.reduce((a, b) => a + b, 0) / v.length - 4) / 6)) : null;
}
