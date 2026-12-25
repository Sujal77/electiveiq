import { CUTS, HEADER, rank, gradeFor, label, aGap, nextGrade } from './grading.js';
const f1 = n => +(+n).toFixed(1), sign = n => (n >= 0 ? '+' : '−') + Math.abs(f1(n));
/** The curve as a ruler from 0 to full marks, one band per grade, with the class average marked. */
export function curve(r, h, mark = null, tall = false) {
  const cs = CUTS.filter(g => r.cuts[g] != null), X = v => v / r.max * 100;
  const bands = cs.map((g, i) => { const lo = r.cuts[g], hi = i ? r.cuts[cs[i - 1]] : r.max; return `<i class="g${CUTS.indexOf(g)}" style="left:${X(lo)}%;width:${X(hi - lo)}%">${X(hi - lo) > (tall ? 5 : 7) ? h(g) : ''}</i>`; }).join('');
  return `<div class="curve ${tall ? 'tall' : ''}" role="img" aria-label="Average ${r.avg} of ${r.max}. A from ${r.cuts.A}.">${bands}<b style="left:${X(r.avg)}%"><span>Av ${f1(r.avg)}</span></b>${mark != null ? `<b class="you" style="left:${X(mark)}%"><span>You</span></b>` : ''}</div>`;
}
export function calc(r, h, v) {
  if (v === '' || v == null) return '<p class="mute">Enter your total to see where you stand.</p>';
  const m = +v; if (!(m >= 0 && m <= r.max)) return `<p class="note no">Enter a number from 0 to ${r.max}.</p>`;
  const g = gradeFor(r, m), n = nextGrade(r, m);
  return `<p class="note"><b>${g ? `That would have been ${/^A/.test(g) ? 'an' : 'a'} ${h(g)}` : 'Below the lowest cutoff on record'}</b>, ${m === r.avg ? 'exactly the average' : `${f1(Math.abs(m - r.avg))} marks ${m > r.avg ? 'above' : 'below'} the average`}.${n ? ` ${n.need} more for ${/^A/.test(n.grade) ? 'an' : 'a'} ${h(n.grade)}.` : ''}</p>`;
}
const PAGE = 5;
/** Shows nothing but the search box until a course is typed or a ranking is asked for. */
export function gradingPage({ h, ui, records, courses, sampleOn, myCount }) {
  const q = ui.gq.trim().toLowerCase().replace(/^([a-z]{2,5})\s*(f\d*)/, '$1 $2'), real = sampleOn ? [] : records;
  const match = x => (x.no + ' ' + (x.title || '')).toLowerCase().includes(q);
  let out = '';
  if (q) {
    const found = rank(real.filter(match), 'a'), have = new Set(real.map(r => r.no)), none = courses.filter(c => !have.has(c.no) && match(c)).slice(0, 4);
    out = found.slice(0, PAGE).map(r => `<button class="gcard" data-a="gopen" data-v="${h(r.id)}"><b>${h(r.title || r.no)}</b><small>${h(r.no)}${r.sem ? ', ' + h(r.sem) : ''}</small>${curve(r, h, null, true)}<span class="stats"><span><b>${h(label(r, r.avg))}</b><small>at the average</small></span><span><b>Av ${sign(r.cuts.A - r.avg)}</b><small>marks for an A</small></span><span><b>${f1(r.avg)}/${f1(r.max)}</b><small>average</small></span></span></button>`).join('')
      + none.map(c => `<div class="gcard none"><b>${h(c.title)}</b><small>${h(c.no)}</small><p>No grade data for this course yet.</p><div><button data-a="gadd" data-v="${h(c.no)}">Add it</button></div></div>`).join('');
    if (!out) out = '<p class="note">No course found. Try its ID, such as GS F232.</p>';
  } else if (ui.gmode) {
    const all = rank(records, ui.gmode), n = Math.ceil(all.length / PAGE), pg = Math.min(ui.gpage || 0, n - 1);
    out = `${sampleOn ? '<p class="note"><b>Sample figures.</b> These courses are invented until real records are added.</p>' : ''}<div class="glist">${all.slice(pg * PAGE, pg * PAGE + PAGE).map(r => `<button class="gr" data-a="gopen" data-v="${h(r.id)}"><span class="gt"><b>${h(r.title || r.no)}</b><small>${h(r.no)}${r.sem ? ', ' + h(r.sem) : ''}</small></span>${curve(r, h)}<span class="gk"><b>${ui.gmode === 'avg' ? h(label(r, r.avg)) : 'Av ' + sign(aGap(r)) + '%'}</b><small>${ui.gmode === 'avg' ? 'at the average' : 'for an A'}</small></span></button>`).join('')}</div>${n > 1 ? `<div class="pager"><button data-a="gpage" data-v="${pg - 1}" ${pg ? '' : 'disabled'}>Previous</button><small>${pg + 1} of ${n}</small><button data-a="gpage" data-v="${pg + 1}" ${pg < n - 1 ? '' : 'disabled'}>Next</button></div>` : ''}`;
  }
  return { list: out, page: list => `<section class="ghero"><h1>Grade data for any course</h1><input id="gq" type="search" data-g="gq" value="${h(ui.gq)}" placeholder="Course ID, such as GS F232" aria-label="Course ID" autocomplete="off"><div class="gmodes">${[['a', 'Easiest A'], ['avg', 'Grade at average']].map(([k, t]) => `<button data-a="gmode" data-v="${k}" aria-pressed="${!q && ui.gmode === k}">${t}</button>`).join('')}</div></section>
<div class="wrap narrow"><div id="glist" class="stackv">${list}</div>
<details class="fold" ${ui.gadd ? 'open' : ''}><summary><h2>Add grade data</h2></summary><div class="stackv"><p class="mute">Copy the average and cutoffs from your result notice. ${myCount ? `${myCount} added by you.` : 'They are saved on this device and used in your recommendations.'}</p><form id="gform" class="stackv"><div class="form gf"><label>Course ID<input id="g-no" value="${h(ui.gno || '')}" placeholder="GS F232" maxlength="12"></label><label>Course title<input id="g-title" placeholder="Optional" maxlength="80"></label><label>Semester<input id="g-sem" placeholder="2025-26 Sem 2" maxlength="30"></label><label>Class average<input id="g-avg" inputmode="decimal"></label><label>Total marks<input id="g-max" inputmode="decimal" placeholder="200"></label><label>Source<input id="g-src" placeholder="Course notice" maxlength="80"></label></div><h3>Lowest marks for each grade</h3><div class="cuts">${CUTS.map((g, i) => `<label>${g}<input id="g-c${i}x" inputmode="decimal"></label>`).join('')}</div><small>Only A is required.</small><div id="gmsg"></div><div class="row"><button class="pri">Add grade data</button>${myCount ? '<button type="button" data-a="gcopy">Copy my entries</button>' : ''}</div></form><h3>Or paste many at once</h3><p><code>${h(HEADER)}</code></p><textarea id="gpaste" rows="4" aria-label="Grading rows"></textarea><div><button data-a="gpaste">Add these rows</button></div></div></details></div>` };
}
export function gradingSheet(rs, h, v) {
  const r = rs[0];
  return `<div class="sheet"><header><button class="x" data-a="close" aria-label="Close">×</button><small>${h(r.no)}</small><h1 style="font-size:30px">${h(r.title || r.no)}</h1>${r.sample ? '<p><span class="tag demo">Sample, not a real course</span></p>' : ''}</header>${rs.map((r, i) => `<section><h2>${h(r.sem || 'Semester not given')}</h2><small class="src">Source: ${h(r.source)}${r.mine ? ', added by you' : ''}</small><div class="stats"><div><b>${f1(r.avg)}</b><small>average of ${f1(r.max)}</small></div><div><b>${f1(r.cuts.A)}</b><small>A cutoff</small></div><div><b>${h(label(r, r.avg))}</b><small>at the average</small></div></div><div id="cv${i}">${curve(r, h, null, true)}</div>
<label>Try a total<input id="gm${i}" data-calc="${i}" inputmode="decimal" placeholder="Out of ${f1(r.max)}"></label><div id="gc${i}" aria-live="polite">${calc(r, h, '')}</div>
<table><thead><tr><th>Grade</th><th>From</th><th>Against average</th></tr></thead><tbody>${CUTS.filter(g => r.cuts[g] != null).map(g => `<tr><td><b>${g}</b></td><td>${f1(r.cuts[g])}</td><td>Av ${sign(r.cuts[g] - r.avg)}</td></tr>`).join('')}</tbody></table>${r.mine ? `<div><button data-a="gdel" data-v="${h(r.id)}">Delete this entry</button></div>` : ''}</section>`).join('')}</div>`;
}
