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
/** Percentage points above the average needed for an A. Percent, so a course out of 200 compares with one out of 100. */
export const aGap = r => (r.cuts.A - r.avg) / r.max * 100;
export function nextGrade(r, mark) { const up = CUTS.filter(g => r.cuts[g] != null && r.cuts[g] > mark).pop(); return up ? { grade: up, need: +(r.cuts[up] - mark).toFixed(2) } : null; }
export function rank(records, mode) {
  const at = r => GRADES[gradeFor(r, r.avg)] ?? 0;
  return [...records].sort(mode === 'avg' ? (a, b) => at(b) - at(a) || aGap(a) - aGap(b) : (a, b) => aGap(a) - aGap(b));
}
/** 0 to 1 for the recommendation engine: the grade an average student got, averaged over semesters. */
export function curveScore(records) {
  const v = (records || []).map(r => GRADES[gradeFor(r, r.avg)]).filter(x => x != null);
  return v.length ? Math.max(0, Math.min(1, (v.reduce((a, b) => a + b, 0) / v.length - 4) / 6)) : null;
}
const s = (no, title, avg, ...c) => ({ no, title, sem: 'Sample semester', avg, max: 200, cuts: Object.fromEntries(CUTS.map((g, i) => [g, c[i]])), source: 'Invented', sample: true });
export const SAMPLES = [
  s('DEMO F101', 'Sample course one', 118, 140, 126, 112, 98, 84, 70, 52), s('DEMO F102', 'Sample course two', 92, 148, 130, 110, 92, 74, 58, 40),
  s('DEMO F103', 'Sample course three', 141, 158, 148, 136, 122, 106, 90, 70), s('DEMO F104', 'Sample course four', 104, 152, 134, 116, 100, 82, 64, 46), s('DEMO F105', 'Sample course five', 76, 118, 102, 86, 72, 58, 44, 30)];
