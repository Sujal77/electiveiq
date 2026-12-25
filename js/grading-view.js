import { CUTS, gradeFor, label, nextGrade } from './grading.js';
const f1 = n => +(+n).toFixed(1), sign = n => (n >= 0 ? '+' : '−') + Math.abs(f1(n)), an = g => (/^A/.test(g) ? 'an ' : 'a ') + g;
/** The curve as a ruler from 0 to full marks, one band per grade, with the class average marked. */
export function curve(r, h, mark = null) {
  const cs = CUTS.filter(g => r.cuts[g] != null), X = v => v / r.max * 100;
  const bands = cs.map((g, i) => { const lo = r.cuts[g], hi = i ? r.cuts[cs[i - 1]] : r.max; return `<i class="g${CUTS.indexOf(g)}" style="left:${X(lo)}%;width:${X(hi - lo)}%">${X(hi - lo) > 6 ? h(g) : ''}</i>`; }).join('');
  return `<div class="curve" role="img" aria-label="Average ${r.avg} of ${r.max}. A from ${r.cuts.A}.">${bands}<b style="left:${X(r.avg)}%"><span>Av ${f1(r.avg)}</span></b>${mark != null ? `<b class="you" style="left:${X(mark)}%"><span>You</span></b>` : ''}</div>`;
}
export function calc(r, h, v) {
  if (v === '' || v == null) return '';
  const m = +v; if (!(m >= 0 && m <= r.max)) return `<p class="note no">Enter a number from 0 to ${r.max}.</p>`;
  const g = gradeFor(r, m), n = nextGrade(r, m);
  return `<p class="note"><b>${g ? 'That would have been ' + h(an(g)) : 'Below the lowest cutoff on record'}</b>.${n ? ` ${n.need} more for ${h(an(n.grade))}.` : ''}</p>`;
}
export const gradeBlock = (rs, h) => rs.map((r, i) => `<div class="stackv">${r.sem ? `<b>${h(r.sem)}</b>` : ''}<div class="stats"><div><b>${h(label(r, r.avg))}</b><small>at the average</small></div><div><b>Av ${sign(r.cuts.A - r.avg)}</b><small>marks for an A</small></div><div><b>${f1(r.avg)}/${f1(r.max)}</b><small>average</small></div></div><div id="cv${i}">${curve(r, h)}</div><input id="gm${i}" data-calc="${i}" inputmode="decimal" placeholder="Your marks out of ${f1(r.max)}" aria-label="Your marks"><div id="gc${i}" aria-live="polite"></div><small>Source: ${h(r.source)}${r.mine != null ? `. Added by you. <button class="inl" data-a="gdel" data-v="${r.mine}">Delete</button>` : ''}</small></div>`).join('');
export const gradeForm = () => `<form id="gform" class="stackv"><div class="form"><label>Class average<input id="g-avg" inputmode="decimal"></label><label>Total marks<input id="g-max" inputmode="decimal" placeholder="200"></label><label>Semester<input id="g-sem" placeholder="2025-26 Sem 2" maxlength="30"></label><label>Source<input id="g-src" placeholder="Course notice" maxlength="80"></label></div><p>Lowest marks for each grade. Only A is required.</p><div class="cuts">${CUTS.map((g, i) => `<label>${g}<input id="g-c${i}x" inputmode="decimal"></label>`).join('')}</div><div id="gmsg"></div><button class="pri">Add grade data</button></form>`;
