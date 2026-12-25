// Branch code, CGPA and career path in; one DEL, one HUEL and one OPEL out. Everything else opens only when asked for.
import * as E from './engine.js';
import { TOPICS, STYLES, SKILLS, GOALS, CAREERS, DAY } from './taxonomy.js';
import { parseAny } from './importer.js';
import { CUTS, problem, pastScore } from './grading.js';
import { curve, calc, gradeBlock, gradeForm } from './grading-view.js';

const $ = s => document.querySelector(s), h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), T = ['DEL', 'HUEL', 'OPEL'], KEY = 'electiveiq.v2';
const FRESH = { code: '', cgpa: '', career: '', goal: 'balanced', good: [], done: false, base: null, picks: null, book: [], imported: null };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let S = { ...FRESH, ...read() }, db, book = [], M, openNo;
const UI = { turned: {}, more: false, edit: false, q: '', n: 5 };
const marks = () => ['cgpa', 'light'].includes(S.goal);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage may be blocked */ } };
const route = () => (['courses', 'data'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home');
const byNo = n => M.map.get(n);

/* ---------- model ---------- */
function model() {
  const code = E.branchOf(S.code, db), b = db.branches[code], courses = db.courses;
  const map = new Map(courses.map(c => [c.no, c])), base = b ? (S.base || b.preset).map(n => map.get(n)).filter(Boolean) : [];
  const p = { cgpa: S.cgpa, career: marks() ? '' : S.career, priority: S.goal, strengths: S.good }, inBase = new Set(base.map(c => c.no));
  const curves = no => [...book.filter(r => r.no === no), ...S.book.map((r, i) => ({ ...r, mine: i })).filter(r => r.no === no)];
  const scored = new Map(courses.map(c => [c.no, E.scoreCourse(c, p, [], curves(c.no))]));
  const now = base.map(c => c.no), pre = c => E.prereqStatus(c, code, db, now);
  const type = c => (inBase.has(c.no) ? null : E.electiveType(c, code, db)), by = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of courses) { const t = type(c); if (t && pre(c).state !== 'missing' && E.fits(base, c).ok) by[t].push(c); }
  for (const t of T) by[t].sort((x, y) => scored.get(y.no).score - scored.get(x.no).score);
  M = { code, b, map, base, p, curves, scored, type, by, pre };
}
/** The three picks, plus the ranked alternatives for each that still sit with the other two. */
function picks() {
  if (!S.picks || Object.entries(S.picks).some(([t, n]) => !M.by[t].some(c => c.no === n))) {
    const top = E.generateCombos(Object.fromEntries(T.map(t => [t, M.by[t].length ? 1 : 0])), M.by, M.scored, M.p, M.base, {}, 1).combos[0];
    S.picks = Object.fromEntries((top?.courses || []).map(c => [M.type(c), c.no]));
  }
  return T.map(t => { const rest = T.filter(x => x !== t).map(x => byNo(S.picks[x])).filter(Boolean); return { t, c: byNo(S.picks[t]) || null, list: M.by[t].filter(c => E.fits([...M.base, ...rest], c).ok) }; });
}

/* ---------- pieces ---------- */
const needText = n => n.names.map(x => x.t).join(' or ');
/** Electives that fit the week but need a course the student has not done. */
const later = t => db.courses.filter(c => M.type(c) === t && M.pre(c).state === 'missing' && E.fits(M.base, c).ok);
/** One short line for a pick. Picks never have a missing prerequisite. */
const preLine = c => { const p = M.pre(c); return p.state === 'met' ? `Prerequisite done: ${p.needs.map(needText).join(', ')}` : 'No prerequisite listed'; };
const WHEN = { FN: 'morning', AN: 'afternoon' }, half = t => WHEN[t.slice(0, 2)] || t, MON = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** Exams that share a date with another course in the student's semester. */
const dayLines = c => E.sameDay(c, [...M.base, ...T.map(t => byNo(S.picks?.[t])).filter(Boolean)]).map(d => {
  const [a, b] = d.date.split('/'), x = d.kind === 'midsem' ? 'Midsem' : 'Compre';
  return `${x} is the same day as ${d.with.map(w => `${w.title} (${half(w.time) === half(d.time) ? w.time : half(w.time)})`).join(' and ')}: ${+a} ${MON[+b]}, ${d.with.some(w => half(w.time) === half(d.time)) ? d.time : half(d.time)}`;
});
function pastBlock(c) {
  const p = c.past; if (!p) return '<p>No grading on record for this course yet.</p>';
  const link = `<a href="${h(db.curve.url)}/course/${h((c.same || c.no).replace(' ', '-'))}" target="_blank" rel="noopener">All cutoffs on ${h(db.curve.title)}</a>`;
  return `<div class="stats">${p.g ? `<div><b>${h(p.g)}</b><small>average grade</small></div>` : ''}${p.up != null ? `<div><b>${Math.abs(p.up)}%</b><small>an A began this far ${p.up < 0 ? 'below' : 'above'} the average</small></div>` : ''}<div><b>${p.n}</b><small>semester${p.n > 1 ? 's' : ''} on record</small></div></div><p>From the latest semester on record. ${link}.</p>`;
}
function preBlock(c) {
  const p = M.pre(c), src = `<a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">official list</a>`;
  const says = n => (!M.b ? '' : n.ok ? (n.co ? 'done or taken alongside' : 'done') : n.doing ? 'you study this in 2-2, so take the course later' : n.co ? 'must be done before or alongside' : 'not done by 2-2');
  return `<section><h2>Prerequisites</h2>${p.needs.length ? `<ul class="why">${p.needs.map(n => `<li${M.b && !n.ok ? ' class="w"' : ''}>${n.names.map(x => `${h(x.t)} (${h(x.no)})`).join(' or ')}${says(n) ? ': ' + says(n) : ''}</li>`).join('')}</ul>` : `<p>${p.state === 'none' ? 'None.' : 'This course has no entry in the ' + src + '.'}</p>`}</section>`;
}
const hours = s => { const by = {}; for (const x of s.slots) (by[x.d] ||= []).push(x.h); return Object.entries(by).map(([d, a]) => `${DAY[d]} ${a.join(', ')}`).join('; '); };
function week(sol) {
  const at = {}; let max = 10; for (const k of sol) for (const x of k.section.slots) { at[x.h + '-' + x.d] = k; max = Math.max(max, x.h); }
  let o = '<span></span>' + DAY.map(d => `<span class="d">${d}</span>`).join('');
  for (let r = 1; r <= max; r++) { o += `<span class="n">${r}</span>`; for (let d = 0; d < 6; d++) { const k = at[r + '-' + d], c = k && byNo(k.no); o += c ? `<span class="t on ${M.type(c) || 'CORE'}" title="${h(c.title)} ${h(k.section.id)}">${h(c.no).replace(' ', '<br>')}</span>` : '<span class="t"></span>'; } }
  return `<div class="week" role="group" aria-label="Weekly timetable">${o}</div>`;
}
function cdcBox() {
  if (!S.code.trim()) return '';
  if (!M.b) return S.code.trim().length < 2 ? '' : '<p class="note">No CDC list for that code yet. Codes that work: ' + Object.keys(db.branches).join(', ') + '.</p>';
  return `<div class="note stackv"><div class="row between"><b>${h(M.b.name)}</b><button type="button" class="inl" data-a="edit">${UI.edit ? 'Done' : 'Edit'}</button></div><p>${M.base.length} CDCs added: ${M.base.map(c => UI.edit ? `<button type="button" class="tag" data-a="drop" data-v="${h(c.no)}" aria-label="Remove ${h(c.title)}">${h(c.no)} ×</button>` : h(c.no)).join(UI.edit ? ' ' : ', ')}</p>${UI.edit ? `<small>Remove any you have already finished. ECON F211 can be swapped with MGTS F211.</small><div class="row">${S.base ? '<button type="button" data-a="reset">Reset</button>' : ''}${['ECON F211', 'MGTS F211'].filter(n => !M.base.some(c => c.no === n)).map(n => `<button type="button" data-a="add" data-v="${n}">Add ${n}</button>`).join('')}</div>` : ''}${M.b.note ? `<small>${h(M.b.note)}</small>` : ''}</div>`;
}

/* ---------- pages ---------- */
const V = {
  home() {
    if (!S.done || !M.b) return `<section class="page"><h1>Find electives that fit you</h1><form id="home" class="ask"><div class="stackv"><label>Branch code<input id="f-code" data-f="code" value="${h(S.code)}" placeholder="A4, A7, B4A7 or your BITS ID" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="cdc">${cdcBox()}</div></div>
<label>CGPA<input id="f-cgpa" data-f="cgpa" value="${h(S.cgpa)}" inputmode="decimal" placeholder="Out of 10" autocomplete="off"></label>
<div class="stackv" role="group" aria-labelledby="gl"><span class="lab" id="gl">What matters most?</span><div class="chips">${GOALS.map(([k, t]) => `<button type="button" data-a="goal" data-v="${k}" aria-pressed="${S.goal === k}">${t}</button>`).join('')}</div></div>
${marks() ? `<div class="stackv" role="group" aria-labelledby="sl"><span class="lab" id="sl">What do you score well in?</span><div class="chips">${Object.entries(SKILLS).map(([k, t]) => `<button type="button" data-a="good" data-v="${k}" aria-pressed="${S.good.includes(k)}">${h(t)}</button>`).join('')}</div></div>` : `<div class="stackv"><label>Career path<input id="f-career" data-f="career" value="${h(S.career)}" placeholder="Type yours, or pick one" autocomplete="off"></label><div class="chips">${CAREERS.filter((c, i) => UI.more || i < 4 || S.career === c.name).map(c => `<button type="button" data-a="career" data-v="${h(c.name)}" aria-pressed="${S.career === c.name}">${h(c.name)}</button>`).join('')}${UI.more ? '' : '<button type="button" data-a="more">More</button>'}</div></div>`}
<div id="msg"></div><button class="pri big">Find my electives</button></form></section>`;
    const ps = picks(), cs = ps.map(x => x.c).filter(Boolean), k = E.scoreCombo(cs, M.scored, M.p, M.base);
    const card = ({ t, c, list }) => {
      if (!c) return `<article class="pick none"><b>${t}</b><p>${later(t).length ? `Every ${t} that fits your timetable needs a course you have not done yet: ${h(later(t).map(c => c.title).join(', '))}. Take a second HUEL or OPEL this time.` : 'Nothing fits your timetable.'}</p></article>`;
      const s = M.scored.get(c.no), at = list.indexOf(c) + 1;
      return `<article class="pick ${t}"><b>${t}</b><h2>${h(c.title)}</h2><p>${h(c.no)}. ${h(s.why[0]?.t || (list.length < 2 ? `The only ${t} that fits with the other two` : marks() && c.past?.g ? `The average student got ${/^A/.test(c.past.g) ? 'an' : 'a'} ${c.past.g}` : 'Fits your timetable'))}.</p><p class="pre">${h(preLine(c))}${dayLines(c).map(l => '<br>' + h(l)).join('')}</p><div class="row"><button data-a="open" data-v="${h(c.no)}">Details</button>${list.length < 2 ? '' : UI.turned[t] ? `<span class="pg"><button data-a="turn" data-t="${t}" data-v="-1" aria-label="Previous ${t}" ${at < 2 ? 'disabled' : ''}>‹</button>${at} of ${list.length}<button data-a="turn" data-t="${t}" data-v="1" aria-label="Next ${t}" ${at >= list.length ? 'disabled' : ''}>›</button></span>` : `<button data-a="turn" data-t="${t}" data-v="1">Show another</button>`}</div></article>`;
    };
    return `<section class="page wide"><div class="intro"><h1>Your electives</h1><p>${h(M.code)}, CGPA ${h(S.cgpa)}, ${h([marks() ? GOALS.find(g => g[0] === S.goal)[1] : E.careerTopics(S.career).names[0] || S.career].join(''))} <button class="inl" data-a="again">Change</button></p></div><div class="picks">${ps.map(card).join('')}</div>
<div class="intro"><p>${k.issues.length ? h(k.issues[0]) : `No classes or exams at the same time. ${k.units} units in all, so check your limit.`} Slots and exam dates are from last year’s timetable.${marks() ? ' Grading is from past semesters and can change.' + (cs.some(c => !c.past) ? ` No grading on record for ${h(cs.filter(c => !c.past).map(c => c.no).join(', '))}.` : '') : ''}</p><div class="row"><button class="pri" data-a="copy">Copy my electives</button></div></div>
<details class="fold"><summary>See my week</summary>${k.timetable.ok ? week(k.timetable.picks) : ''}</details></section>`;
  },
  courses: () => `<section class="page"><h1>Look up a course</h1><input id="q" class="bigq" type="search" data-q value="${h(UI.q)}" placeholder="Course ID or name, such as GS F232" aria-label="Course ID or name" autocomplete="off"><div id="list" class="stackv">${found()}</div></section>`,
  data: () => `<section class="page"><h1>About the data</h1><div class="stackv prose"><p><b>Official:</b> course names, units, faculty, slots and exam dates come from the <a href="${h(db.source.url)}" target="_blank" rel="noopener">${h(db.source.title)}</a>. CDC lists come from <a href="${h(db.structure.url)}" target="_blank" rel="noopener">${h(db.structure.title)}</a>. Prerequisites come from the <a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">${h(db.prereqs.title)}</a>. ${db.courses.length} courses are loaded.</p><p><b>Prerequisites:</b> we assume you passed first year and your branch’s 2-1 CDCs, and leave out any elective that needs more. ${db.courses.filter(c => !c.prereq).length} loaded courses have no entry in the official list, and their pages say so.</p><p><b>Our judgement:</b> how a course links to a career, its likely assessment and its workload. These come from course titles and class hours, not handouts. DEL and OPEL labels are ours too, so confirm them in the ERP.</p><p><b>Grading:</b> the average grade and how far an A sat above it come from <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>, for the latest semester it has. ${db.courses.filter(c => c.past).length} of our courses have this. It shows the past, not a promise.</p><p><b>Missing:</b> the ${h(db.target)} timetable and third-year core courses of other branches.</p></div><details class="fold"><summary>Load a new timetable</summary><div class="stackv"><p>One section per line: <code>GS F232|Introductory Psychology|3 - 3|L1|Faculty|6155|M W F 8|10/03 FN1|05/05 FN</code>. JSON from a timetable generator may also work. It changes the slots on this device only.</p><textarea id="imp" rows="5" aria-label="Timetable rows"></textarea><div class="row"><button data-a="import">Load</button>${S.imported ? '<button data-a="unimport">Go back to the built-in timetable</button>' : ''}</div><div id="impmsg"></div></div></details></section>`
};
function found() {
  const q = UI.q.trim().toLowerCase().replace(/^([a-z]{2,5})\s*(f\d*)$/, '$1 $2'); if (q.length < 2) {
    if (!UI.top) return '<div><button data-a="top">Best graded HUELs</button></div>';
    const a = db.courses.filter(c => c.humanities && c.past).map(c => [c, pastScore(c.past)]).sort((x, y) => y[1] - x[1]);
    return `<h2>Best graded HUELs</h2>` + a.slice(0, UI.n).map(([c]) => `<button class="hit HUEL" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}: average grade ${h(c.past.g)}${c.past.up > 0 ? `, and an A began ${c.past.up}% above the average` : ''}</small></button>`).join('') + (a.length > UI.n ? '<div><button data-a="moreHits">Show more</button></div>' : '') + `<small>From past semesters, so it can change. Source: <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>.</small>`;
  }
  const a = db.courses.filter(c => (c.no + ' ' + c.title).toLowerCase().includes(q) && !(c.same && !c.no.toLowerCase().startsWith(q)));
  return a.slice(0, UI.n).map(c => `<button class="hit ${M.type(c) || 'CORE'}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}${M.type(c) ? ', ' + M.type(c) : ''}</small></button>`).join('') + (a.length > UI.n ? '<div><button data-a="moreHits">Show more</button></div>' : '') || '<p class="note">No course found with that ID or name.</p>';
}
function openCourse(no) {
  const c = byNo(no); openNo = no; const t = M.type(c), s = M.scored.get(no), rs = M.curves(no), fit = M.b && t ? E.fits(M.base, c) : null;
  sheet.innerHTML = `<div class="sheet"><button class="x" data-a="close" aria-label="Close">×</button><div class="stackv"><p>${t ? `<span class="ty ${t}">${t}</span> ` : ''}${h(no)}, ${c.U} units</p><h1>${h(c.title)}</h1>${fit ? `<p class="note ${fit.ok ? '' : 'no'}">${fit.ok ? 'Fits with your CDCs.' : h(fit.reason) + '.'}</p>` : ''}</div>
${t && S.done && s.why.length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.map(w => `<li>${h(w.t)}</li>`).join('')}${s.watch.map(w => `<li class="w">${h(w)}</li>`).join('')}</ul></section>` : ''}
${preBlock(c)}
<section><h2>Grades</h2>${rs.length ? gradeBlock(rs, h) : pastBlock(c)}<details class="fold"><summary>Add grade data</summary>${gradeForm()}</details></section>
<section><h2>Classes and exams</h2><ul class="secs">${c.sections.map(x => `<li><b>${h(x.id)}</b> ${h(hours(x))}<small>${h(x.instructor)}${x.room ? ', room ' + h(x.room) : ''}</small></li>`).join('')}</ul><p>Midsem ${h(c.midsem || 'not listed')}. Compre ${h(c.compre || 'not listed')}.</p>${M.b ? dayLines(c).map(l => `<p>${h(l)}.</p>`).join('') : ''}${c.tags.styles.length ? `<small>Likely assessment, judged from the title: ${c.tags.styles.map(x => STYLES[x].toLowerCase()).join(', ')}.</small>` : ''}</section></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}

/* ---------- render and events ---------- */
function render() {
  const r = route(), f = document.activeElement?.id;
  $('#nav').innerHTML = [['home', 'Electives'], ['courses', 'Courses']].map(([k, t]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  view.innerHTML = V[r](); const el = f && document.getElementById(f); if (el) { el.focus({ preventScroll: true }); if (el.matches('input') && el.type !== 'search') el.setSelectionRange(el.value.length, el.value.length); }
}
const redo = fn => { fn(); model(); save(); render(); };
let tt; const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3000); };
const setBase = fn => redo(() => { S.base = fn(M.base.map(c => c.no)); S.picks = null; });
const A = {
  open: openCourse, close: () => sheet.close(), edit: () => { UI.edit = !UI.edit; $('#cdc').innerHTML = cdcBox(); },
  drop: v => setBase(a => a.filter(x => x !== v)), add: v => setBase(a => [...a, v]), reset: () => redo(() => { S.base = null; S.picks = null; }),
  goal: v => redo(() => { S.goal = v; S.picks = null; }), good: v => redo(() => { S.good = S.good.includes(v) ? S.good.filter(x => x !== v) : [...S.good, v]; S.picks = null; }),
  career: v => redo(() => { S.career = v; }), more: () => { UI.more = true; render(); },
  again: () => { redo(() => { S.done = false; }); scrollTo(0, 0); },
  turn: (v, el) => { const t = el.dataset.t, x = picks().find(p => p.t === t), n = x.list[x.list.indexOf(x.c) + +v]; if (n) { UI.turned[t] = true; S.picks = { ...S.picks, [t]: n.no }; const was = $('.fold')?.open; save(); render(); if (was) $('.fold').open = true; } },
  copy: async () => { const t = 'My electives\n' + picks().filter(x => x.c).map(x => `${x.t}: ${x.c.no} ${x.c.title}`).join('\n') + '\n' + location.href.split('#')[0]; try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Your browser blocked copying'); } },
  top: () => { UI.top = true; UI.n = 5; $('#list').innerHTML = found(); },
  moreHits: () => { UI.n += 5; $('#list').innerHTML = found(); },
  gdel: v => { redo(() => { S.book = S.book.filter((_, i) => i !== +v); }); openCourse(openNo); },
  theme: () => { const e = document.documentElement, t = e.dataset.theme === 'light' ? 'dark' : 'light'; e.dataset.theme = t; try { localStorage.setItem('electiveiq.theme', t); } catch { /* not saved */ } },
  import: () => { const r = parseAny($('#imp').value), n = applyImport(r.courses); if (!n) { $('#impmsg').innerHTML = `<p class="note no">Nothing loaded. ${h(r.errors[0] || 'No line matched a known course')}.</p>`; return; } redo(() => { S.imported = r.courses; S.picks = null; }); toast(`${n} course${n > 1 ? 's' : ''} updated`); },
  unimport: () => { S.imported = null; S.picks = null; save(); location.reload(); }
};
/** Replaces slots, faculty and exam dates of courses we know. Returns how many changed. */
function applyImport(list) { let n = 0; for (const c of list || []) { const i = db.courses.findIndex(x => x.no === c.no); if (i >= 0) { const o = db.courses[i]; db.courses[i] = { ...o, sections: c.sections, midsem: c.midsem, compre: c.compre }; n++; } } return n; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && (db || b.dataset.a === 'theme')) A[b.dataset.a]?.(b.dataset.v, b); else if (e.target === sheet) sheet.close(); });
document.addEventListener('input', e => {
  if (!db) return;
  const el = e.target, d = el.dataset;
  if (d.f) { S[d.f] = el.value; if (d.f === 'code') { S.base = null; UI.edit = false; } S.picks = null; model(); save(); if (d.f === 'code') $('#cdc').innerHTML = cdcBox(); }
  else if ('q' in d) { UI.q = el.value; UI.n = 5; $('#list').innerHTML = found(); }
  else if (d.calc) { const r = M.curves(openNo)[+d.calc], v = el.value.trim(); $('#gc' + d.calc).innerHTML = calc(r, h, v); $('#cv' + d.calc).innerHTML = curve(r, h, v !== '' && +v >= 0 && +v <= r.max ? +v : null); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (!db) return;
  if (e.target.id === 'home') {
    const g = +S.cgpa, m = !M.b ? 'Enter your branch code, such as A4 or A7.' : !(g > 0 && g <= 10) ? 'Enter your CGPA, up to 10.' : marks() && !S.good.length ? 'Pick at least one thing you score well in.' : !marks() && !E.careerTopics(S.career).main.length ? 'Pick a career path, or name a field such as finance or robotics.' : '';
    if (m) { $('#msg').innerHTML = `<p class="note no">${m}</p>`; return; }
    UI.turned = {}; redo(() => { S.done = true; S.picks = null; }); scrollTo(0, 0);
  }
  if (e.target.id === 'gform') {
    const n = id => { const v = $(id).value.trim(); return v === '' ? null : +v; };
    const r = { no: openNo, sem: $('#g-sem').value.trim(), avg: n('#g-avg') ?? NaN, max: n('#g-max'), cuts: Object.fromEntries(CUTS.map((g, i) => [g, n(`#g-c${i}x`)]).filter(x => x[1] != null)), source: $('#g-src').value.trim() }, bad = problem(r);
    if (bad) { $('#gmsg').innerHTML = `<p class="note no">${h(bad)}.</p>`; return; }
    redo(() => { S.book = [...S.book, r]; }); openCourse(openNo); toast('Grade data added');
  }
});
addEventListener('hashchange', () => { if (!db) return; if (location.hash === '#main-start') return; if (sheet.open) sheet.close(); render(); scrollTo(0, 0); });
async function start() {
  // The page already shows the form (index.html), so this only has to bring it to life.
  try { const r = await fetch($('link[as=fetch]').href); if (!r.ok) throw new Error(r.status); db = await r.json(); }
  catch { document.documentElement.className = ''; view.innerHTML = '<section class="page"><h1>The course data did not load</h1><p>Check your connection and reload the page.</p></section>'; return; }
  for (const el of document.querySelectorAll('#home [data-f]')) if (el.value) S[el.dataset.f] = el.value; // typed before we were ready
  applyImport(S.imported); model(); render(); document.documentElement.className = '';
  try { book = (await (await fetch('data/grading.json', { cache: 'no-cache' })).json()).records; if (book.length) { model(); if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) render(); } } catch { /* grades are optional */ }
}
start();
