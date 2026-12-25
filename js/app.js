// Branch code, CGPA and career path in; one DEL, one HUEL and one OPEL out. Everything else opens only when asked for.
import * as E from './engine.js';
import { TOPICS, STYLES, SKILLS, GOALS, CAREERS, COMMON, PLANS, PLAN_AS, FIELDS, MBA_FIELDS, DAY } from './taxonomy.js';
import { parseAny } from './importer.js';
import { CUTS, problem, pastScore } from './grading.js';
import { curve, calc, gradeBlock, gradeForm } from './grading-view.js';

const $ = s => document.querySelector(s), h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), T = ['DEL', 'HUEL', 'OPEL'], KEY = 'electiveiq.v2';
const FRESH = { code: '', cgpa: '', career: '', goal: 'balanced', want: '', plan: '', field: '', good: [], done: false, base: null, picks: null, book: [], imported: null };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let S = { ...FRESH, ...read() }, db, book = [], M, openNo;
const UI = { pi: 0, turned: {}, more: false, moref: false, edit: false, q: '', n: 5 };
const marks = () => ['cgpa', 'light'].includes(S.goal);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage may be blocked */ } };
const route = () => (['courses', 'data'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home');
const byNo = n => M.map.get(n);

/* ---------- model ---------- */
function model() {
  const code = E.branchOf(S.code, db), b = db.branches[code], courses = db.courses;
  const map = new Map(courses.map(c => [c.no, c])), base = b ? (S.base || b.preset).map(n => map.get(n)).filter(Boolean) : [];
  const p = { cgpa: S.cgpa, career: marks() ? '' : S.career, priority: S.goal, strengths: S.good, want: S.want.trim() ? E.readWant(S.want) : null, study: S.plan && S.field.trim() ? { plan: S.plan, field: S.field } : null }, inBase = new Set(base.map(c => c.no));
  const curves = no => [...book.filter(r => r.no === no), ...S.book.map((r, i) => ({ ...r, mine: i })).filter(r => r.no === no)];
  const scored = new Map(courses.map(c => [c.no, E.scoreCourse(c, p, [], curves(c.no))]));
  const now = base.map(c => c.no), pre = c => E.prereqStatus(c, code, db, now);
  const type = c => c.project ? c.type : (inBase.has(c.no) ? null : E.electiveType(c, code, db)), by = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of courses) { const t = type(c); if (t && pre(c).state !== 'missing' && E.fits(base, c).ok) by[t].push(c); }
  for (const t of T) by[t].sort((x, y) => scored.get(y.no).score - scored.get(x.no).score);
  const proj = E.projectsFor(code, db, p); for (const x of proj) { map.set(x.c.no, x.c); scored.set(x.c.no, x.s); }
  M = { proj: proj.map(x => x.c), code, b, map, base, p, curves, scored, type, by, pre };
}
/** The three picks, plus the ranked alternatives for each that still sit with the other two. */
function picks() {
  if (!S.picks || Object.values(S.picks).filter(n => byNo(n)?.project).length > 1 || Object.entries(S.picks).some(([t, n]) => byNo(n)?.project ? byNo(n).type !== t : !M.by[t].some(c => c.no === n))) {
    const top = E.generateCombos(Object.fromEntries(T.map(t => [t, M.by[t].length ? 1 : 0])), M.by, M.scored, M.p, M.base, {}, 1).combos[0];
    S.picks = Object.fromEntries((top?.courses || []).map(c => [M.type(c), c.no]));
    if (!M.by.DEL.length) { const p = M.proj.find(c => c.type === 'DEL'); if (p) S.picks.DEL = p.no; } // no DEL course fits: a project can
  }
  return T.map(t => { const rest = T.filter(x => x !== t).map(x => byNo(S.picks[x])).filter(Boolean); return { t, c: byNo(S.picks[t]) || null, list: M.by[t].filter(c => E.fits([...M.base, ...rest], c).ok) }; });
}

/* ---------- pieces ---------- */
const id = c => c.no.split(':')[0], hoursOf = c => db.projects.depts[c.dept].hours;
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
/** BITS allows up to 25 units a semester (ARCD). Over that, name the weakest pick to leave out. */
function units(k, ps) {
  if (k.units <= 25) return `${k.units} units in all, within the 25-unit limit.`;
  // Leave a course that comes back next semester before one that does not; among equals, the weakest match.
  const back = c => (c.project || c.odd ? 0 : 1), sc = c => M.scored.get(c.no).score;
  let n = k.units; const skip = [], left = ps.filter(x => x.c).sort((a, b) => back(a.c) - back(b.c) || sc(a.c) - sc(b.c));
  while (n > 25 && left.length) { const x = left.shift(); n -= x.c.U; skip.push(x); }
  const names = skip.map(x => x.t).join(' and the '), all = skip.every(x => !back(x.c)), it = skip.length > 1 ? 'they' : 'it';
  return `All together these are ${k.units} units, over the 25-unit limit. Leave the ${names} for now: ${all ? `${it} also run${skip.length > 1 ? '' : 's'} in the odd semester, so you can take ${skip.length > 1 ? 'them' : 'it'} in 3-1.` : `${it} match${skip.length > 1 ? '' : 'es'} you least.`}`;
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

/* ---------- form pieces, each redrawn on its own so typing is never interrupted ---------- */
const chip = (a, v, t, on) => `<button type="button" data-a="${a}" data-v="${h(v)}" aria-pressed="${on}">${h(t)}</button>`;
/** The student's own department first, then the common ones, then the rest. */
const ranked = list => { const d = M.b?.depts || [], r = c => (c.d.some(x => d.includes(x)) ? 0 : COMMON.includes(c.name) ? 1 : 2); return [...list].sort((a, b) => r(a) - r(b)); };
const few = (list, n, cur) => { const a = ranked(list), top = a.slice(0, n), on = a.find(c => c.name === cur); return on && !top.includes(on) ? [...top, on] : top; };
const goalChips = () => GOALS.map(([k, t]) => chip('goal', k, t, S.goal === k)).join('');
function wantNote() {
  if (S.want.trim().length < 3) return '';
  const w = E.readWant(S.want), yes = [w.goal && GOALS.find(g => g[0] === w.goal)[1].replace(/^[A-Z]/, x => x.toLowerCase()), ...E.wantNames(w.like)].filter(Boolean), no = E.wantNames(w.avoid);
  if (!yes.length && !no.length) return '<small>We could not match that yet. Name a subject, a skill, or something to avoid, such as “coding” or “no essays”.</small>';
  return `<small>${yes.length ? `Looking for: ${h(yes.join(', '))}. ` : ''}${no.length ? `Avoiding: ${h(no.join(', '))}. ` : ''}${w.avoid.styles.includes('exams') ? 'A project with a professor has no midsem or compre.' : ''}</small>`;
}
function fitBlock() {
  if (marks()) return `<div class="stackv" role="group" aria-labelledby="sl"><span class="lab" id="sl">What do you score well in?</span><div class="chips">${Object.entries(SKILLS).map(([k, t]) => chip('good', k, t, S.good.includes(k))).join('')}</div></div>`;
  const c = x => chip('career', x.name, x.name, S.career === x.name), groups = [...new Set(CAREERS.map(x => x.g))];
  return `<div class="stackv"><label>Career path<input id="f-career" data-f="career" value="${h(S.career)}" placeholder="Type yours, or pick one" autocomplete="off"></label>${UI.more ? groups.map(g => `<small class="grp">${g}</small><div class="chips">${ranked(CAREERS.filter(x => x.g === g)).map(c).join('')}</div>`).join('') : `<div class="chips">${few(CAREERS, 5, S.career).map(c).join('')}<button type="button" data-a="more">More</button></div>`}</div>`;
}
function studyBlock() {
  const list = S.plan === 'mba' ? MBA_FIELDS : FIELDS, all = UI.moref || S.plan === 'mba';
  return `<div class="stackv" role="group" aria-labelledby="pl"><span class="lab" id="pl">Studying further after BITS?</span><div class="chips">${PLANS.map(([k, t]) => chip('plan', k, t, S.plan === k)).join('')}</div></div>${S.plan ? `<div class="stackv"><label>In which field?<input id="f-field" data-f="field" value="${h(S.field)}" placeholder="Type yours, or pick one" autocomplete="off"></label><div class="chips">${(all ? ranked(list) : few(list, 5, S.field)).map(x => chip('field', x.name, x.name, S.field === x.name)).join('')}${all ? '' : '<button type="button" data-a="moref">More</button>'}</div></div>` : ''}`;
}
const put = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };

/* ---------- pages ---------- */
const V = {
  home() {
    if (!S.done || !M.b) return `<section class="page"><h1>Find electives that fit you</h1><form id="home" class="ask"><div class="stackv"><label>Branch code<input id="f-code" data-f="code" value="${h(S.code)}" placeholder="A4, A7, B4A7 or your BITS ID" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="cdc">${cdcBox()}</div></div>
<label>CGPA<input id="f-cgpa" data-f="cgpa" value="${h(S.cgpa)}" inputmode="decimal" placeholder="Out of 10" autocomplete="off"></label>
<div class="stackv" role="group" aria-labelledby="gl"><span class="lab" id="gl">What matters most?</span><div class="chips" id="goals">${goalChips()}</div><input id="f-want" data-f="want" value="${h(S.want)}" maxlength="160" placeholder="Or type it: coding, no essays" aria-label="What matters most, in your own words" autocomplete="off"><div id="want" aria-live="polite">${wantNote()}</div></div>
<div id="fit">${fitBlock()}</div>
<div id="study" class="ask">${studyBlock()}</div>
<div id="msg"></div><button class="pri big">Find my electives</button></form></section>`;
    const ps = picks(), cs = ps.map(x => x.c).filter(Boolean), k = E.scoreCombo(cs, M.scored, M.p, M.base);
    const taken = cs.find(c => c.project), offer = taken ? null : M.proj[UI.pi % M.proj.length];
    const project = (c, t) => `<b>${t || 'Or a project'}</b><h2>${h(c.title)}</h2><p>${h(id(c))}, a study project with a ${h(db.projects.depts[c.dept].name)} professor. ${h(M.scored.get(c.no).why.find(w => ['career', 'study', 'want', 'strength'].includes(w.f))?.t || (c.type === 'DEL' ? 'In your own department' : 'Outside your department'))}.</p><p class="pre">3 credits. No midsem or compre. ${h(hoursOf(c)[0].toUpperCase() + hoursOf(c).slice(1))} hours a week.<br>One project a semester, and the professor must agree first.${['ms', 'phd'].includes(S.plan) ? `<br>Research work like this also helps ${PLAN_AS[S.plan]} application.` : ''}</p>`;
    // Why the list is as short as it is, shown only once the student starts turning through it.
    const whyFew = (t, list) => {
      const all = db.courses.filter(c => M.type(c) === t), clash = all.filter(c => !E.fits(M.base, c).ok).length, pre = all.filter(c => E.fits(M.base, c).ok && M.pre(c).state === 'missing').length, rest = all.length - clash - pre - list.length;
      const bits = [clash && `${clash} clash${clash > 1 ? '' : 'es'} with your CDCs`, pre && `${pre} need${pre > 1 ? '' : 's'} a course you have not done`, rest > 0 && `${rest} clash${rest > 1 ? '' : 'es'} with your other picks`].filter(Boolean);
      return bits.length ? `<small class="few">${all.length} ${t}s run in 2-2. ${bits.join(', ')}.</small>` : '';
    };
    const card = ({ t, c, list }) => {
      if (c?.project) return `<article class="pick ${t}">${project(c, t)}<div class="row"><button data-a="open" data-v="${h(c.no)}">Get this project</button><button data-a="pnext" data-t="${t}">Another area</button>${M.by[t].length ? `<button data-a="undo">Use a course</button>` : ''}</div></article>`;
      if (!c) return `<article class="pick none"><b>${t}</b><p>${later(t).length ? `Every ${t} that fits your timetable needs a course you have not done yet: ${h(later(t).map(c => c.title).join(', '))}. Take a second HUEL or OPEL this time.` : 'Nothing fits your timetable.'}</p></article>`;
      const s = M.scored.get(c.no), at = list.indexOf(c) + 1;
      return `<article class="pick ${t}"><b>${t}</b><h2>${h(c.title)}</h2><p>${h(c.no)}. ${h(s.why[0]?.t || (list.length < 2 ? `The only ${t} that fits with the other two` : marks() && c.past?.g ? `The average student got ${/^A/.test(c.past.g) ? 'an' : 'a'} ${c.past.g}` : 'Fits your timetable'))}.</p><p class="pre">${h(preLine(c))}<br>${c.odd ? 'Also runs in odd semesters' : 'Runs in even semesters only'}${dayLines(c).map(l => '<br>' + h(l)).join('')}</p><div class="row"><button data-a="open" data-v="${h(c.no)}">Details</button>${list.length < 2 ? '' : UI.turned[t] ? `<span class="pg"><button data-a="turn" data-t="${t}" data-v="-1" aria-label="Previous ${t}" ${at < 2 ? 'disabled' : ''}>‹</button>${at} of ${list.length}<button data-a="turn" data-t="${t}" data-v="1" aria-label="Next ${t}" ${at >= list.length ? 'disabled' : ''}>›</button></span>` : `<button data-a="turn" data-t="${t}" data-v="1">Show another</button>`}${UI.turned[t] ? whyFew(t, list) : ''}</div></article>`;
    };
    return `<section class="page wide"><div class="intro"><h1>Your electives</h1><p>${h(M.code)}, CGPA ${h(S.cgpa)}, ${h([marks() ? GOALS.find(g => g[0] === S.goal)[1] : E.careerTopics(S.career).names[0] || S.career, ...(S.plan ? ['then ' + E.studyAs(S.plan, S.field)] : []), ...(S.want.trim() ? [`“${S.want.trim()}”`] : [])].join(', '))} <button class="inl" data-a="again">Change</button></p></div><div class="picks">${ps.map(card).join('')}${offer ? `<article class="pick PROJ">${project(offer)}<div class="row"><button data-a="take" data-v="${h(offer.no)}">Take it as my ${offer.type}</button><button data-a="open" data-v="${h(offer.no)}">Details</button><button data-a="pmore">Another area</button></div></article>` : ''}</div>
<div class="intro"><p>${k.issues.length ? h(k.issues[0]) : `No classes or exams at the same time. ${units(k, ps)}`} Slots and exam dates are from last year’s timetable.${marks() ? ' Grading is from past semesters and can change.' + (cs.some(c => !c.past && !c.project) ? ` No grading on record for ${h(cs.filter(c => !c.past && !c.project).map(c => c.no).join(', '))}.` : '') : ''}</p><div class="row"><button class="pri" data-a="copy">Copy my electives</button></div></div>
<details class="fold"><summary>See my week</summary>${k.timetable.ok ? week(k.timetable.picks) : ''}</details></section>`;
  },
  courses: () => `<section class="page"><h1>Look up a course</h1><input id="q" class="bigq" type="search" data-q value="${h(UI.q)}" placeholder="Course ID or name, such as GS F232" aria-label="Course ID or name" autocomplete="off"><div id="list" class="stackv">${found()}</div></section>`,
  data: () => `<section class="page"><h1>About the data</h1><div class="stackv prose"><p><b>Official:</b> course names, units, faculty, slots and exam dates come from the <a href="${h(db.source.url)}" target="_blank" rel="noopener">${h(db.source.title)}</a>. CDC lists come from <a href="${h(db.structure.url)}" target="_blank" rel="noopener">${h(db.structure.title)}</a>. Prerequisites come from the <a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">${h(db.prereqs.title)}</a>. ${db.courses.length} courses are loaded.</p><p><b>Even and odd semesters:</b> 2-2 is an even semester, so picks come from the even-semester timetable. We compare it with the <a href="${h(db.odd.url)}" target="_blank" rel="noopener">odd-semester one</a> to say which courses come back in 3-1. That is one year of each, and departments can change it.</p><p><b>Prerequisites:</b> we assume you passed first year and your branch’s 2-1 CDCs, and leave out any elective that needs more. ${db.courses.filter(c => !c.prereq).length} loaded courses have no entry in the official list, and their pages say so.</p><p><b>Projects:</b> rules come from the <a href="${h(db.projects.rules)}" target="_blank" rel="noopener">ARCD questions page</a>, areas and hours from the <a href="${h(db.projects.guide)}" target="_blank" rel="noopener">Students’ Academic Cell guide</a> of 2023, and Mechanical professors from the <a href="${h(db.projects.faculty)}" target="_blank" rel="noopener">department</a>. Other departments’ professors are not loaded yet.</p><p><b>Our judgement:</b> how a course links to a career or a field of study, its likely assessment and its workload. These come from course titles and class hours, not handouts. </p><p><b>DEL or OPEL:</b> your own department’s electives count as DELs, plus the courses from other departments in the <a href="${h(db.dels.url)}" target="_blank" rel="noopener">official course lists</a>. Newer courses may not be in those lists yet, so confirm in the ERP.</p><p><b>Grading:</b> the average grade and how far an A sat above it come from <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>, for the latest semester it has. ${db.courses.filter(c => c.past).length} of our courses have this. It shows the past, not a promise.</p><p><b>Missing:</b> the ${h(db.target)} timetable and third-year core courses of other branches.</p></div><details class="fold"><summary>Load a new timetable</summary><div class="stackv"><p>One section per line: <code>GS F232|Introductory Psychology|3 - 3|L1|Faculty|6155|M W F 8|10/03 FN1|05/05 FN</code>. JSON from a timetable generator may also work. It changes the slots on this device only.</p><textarea id="imp" rows="5" aria-label="Timetable rows"></textarea><div class="row"><button data-a="import">Load</button>${S.imported ? '<button data-a="unimport">Go back to the built-in timetable</button>' : ''}</div><div id="impmsg"></div></div></details></section>`
};
function found() {
  const q = UI.q.trim().toLowerCase().replace(/^([a-z]{2,5})\s*(f\d*)$/, '$1 $2'); if (q.length < 2) {
    if (!UI.top) return '<div><button data-a="top">Best graded HUELs</button></div>';
    const a = db.courses.filter(c => c.humanities && c.past).map(c => [c, pastScore(c.past)]).sort((x, y) => y[1] - x[1]);
    return `<h2>Best graded HUELs</h2>` + a.slice(0, UI.n).map(([c]) => `<button class="hit HUEL" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}: average grade ${h(c.past.g)}${c.past.up > 0 ? `, and an A began ${c.past.up}% above the average` : ''}</small></button>`).join('') + (a.length > UI.n ? '<div><button data-a="moreHits">Show more</button></div>' : '') + `<small>From past semesters, so it can change. Source: <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>.</small>`;
  }
  const a = db.courses.filter(c => (c.no + ' ' + c.title).toLowerCase().includes(q) && !(c.same && !c.no.toLowerCase().startsWith(q)));
  return a.slice(0, UI.n).map(c => `<button class="hit ${M.type(c) || 'CORE'}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}${M.type(c) ? ', ' + M.type(c) : ''}</small></button>`).join('') + (a.length > UI.n ? '<div><button data-a="moreHits">Show more</button></div>' : '') + db.odd.only.filter(([n, t]) => (n + ' ' + t).toLowerCase().includes(q)).slice(0, UI.n).map(([n, t]) => `<div class="hit CORE"><b>${h(t)}</b><small>${h(n)}. Odd semesters only</small></div>`).join('') || '<p class="note">No course found with that ID or name.</p>';
}
/** Everything needed to get a project: who to ask, what to write, and the rules. */
function mail(c, prof) {
  const goal = marks() ? '' : ` I want to work in ${E.low(E.careerTopics(S.career).names[0] || S.career)}, and this area is close to that.`, study = ['ms', 'phd'].includes(S.plan) ? ` I also plan to apply for ${E.studyAs(S.plan, S.field)}.` : '';
  return `Subject: Request for a study project (${id(c)}) next semester\n\nDear Prof. ${prof || '[name]'},\n\nI am a second-year ${M.b.name} student with a CGPA of ${S.cgpa}. I would like to do a study project with you next semester on ${c.title.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}.${goal}${study}\n\nI read [one paper or project of theirs] and was interested in [what caught your attention]. I can give it steady time every week.\n\nCould I meet you for ten minutes this week to discuss it?\n\nRegards,\n[Your name]\n[BITS ID]`;
}
function openProject(c) {
  const d = db.projects.depts[c.dept], a = c.project, s = M.scored.get(c.no), L = (u, t) => `<a href="${h(u)}" target="_blank" rel="noopener">${t}</a>`;
  sheet.innerHTML = `<div class="sheet"><button class="x" data-a="close" aria-label="Close">×</button><div class="stackv"><p><span class="ty ${c.type}">${c.type}</span> ${h(id(c))}, 3 units</p><h1>${h(c.title)}</h1><p>A study project with a ${h(d.name)} professor, in place of a class. No midsem or compre. You are judged on your work, reports and presentations.</p></div>
${s.why.filter(w => w.f !== 'workload').length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.filter(w => w.f !== 'workload').map(w => `<li>${h(w.t)}</li>`).join('')}</ul></section>` : ''}
<section><h2>Who to ask</h2>${a.profs.length ? `<p>These professors list work in this area:</p><ul class="why">${a.profs.map(n => `<li>Prof. ${h(n)}</li>`).join('')}</ul><p>From the ${L(db.projects.faculty, 'department’s list')}. Newer professors may be missing.</p>` : `<p>The ${L(d.url, h(d.name) + ' department')} works in this area. Its faculty pages show who does what.</p>`}</section>
<section><h2>What to write</h2><pre class="mail" id="mail">${h(mail(c, a.profs[0]))}</pre><div><button class="pri" data-a="mail" data-v="${h(c.no)}">Copy email</button></div><p>Fill in the brackets. Professors reply more often to someone who has read their work.</p></section>
<section><h2>How to get it</h2><ul class="why"><li>Email two or three professors now. Places fill first come, first served in many departments.</li><li>Once one agrees, apply for ${h(id(c))} on the ERP.</li><li>Also register for it as a course, or it will not count.</li></ul></section>
<section><h2>Before you decide</h2><ul class="why"><li>Expect ${h(d.hours)} hours a week, by the student guide.</li><li>It is not an automatic A. Your professor grades your work.</li><li>One project a semester until final year, and only one study project in your degree.</li><li>Projects run in both semesters, so you can also do one in 3-1.</li><li>Up to 3 projects count as DELs, and 5 in all.</li></ul><p>Sources: ${L(db.projects.rules, 'ARCD questions')} and the ${L(db.projects.guide, 'Students’ Academic Cell guide, 2023')}.</p></section></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
function openCourse(no) {
  const c = byNo(no); if (c.project) return openProject(c); openNo = no; const t = M.type(c), s = M.scored.get(no), rs = M.curves(no), fit = M.b && t ? E.fits(M.base, c) : null;
  sheet.innerHTML = `<div class="sheet"><button class="x" data-a="close" aria-label="Close">×</button><div class="stackv"><p>${t ? `<span class="ty ${t}">${t}</span> ` : ''}${h(no)}, ${c.U} units</p><h1>${h(c.title)}</h1>${fit ? `<p class="note ${fit.ok ? '' : 'no'}">${fit.ok ? 'Fits with your CDCs.' : h(fit.reason) + '.'}</p>` : ''}</div>
${t && S.done && s.why.length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.map(w => `<li>${h(w.t)}</li>`).join('')}${s.watch.map(w => `<li class="w">${h(w)}</li>`).join('')}</ul></section>` : ''}
${preBlock(c)}
<section><h2>Grades</h2>${rs.length ? gradeBlock(rs, h) : pastBlock(c)}<details class="fold"><summary>Add grade data</summary>${gradeForm()}</details></section>
<section><h2>Classes and exams</h2><ul class="secs">${c.sections.map(x => `<li><b>${h(x.id)}</b> ${h(hours(x))}<small>${h(x.instructor)}${x.room ? ', room ' + h(x.room) : ''}</small></li>`).join('')}</ul><p>${c.odd ? 'Runs in both semesters, so you can also take it in 3-1.' : 'Runs in even semesters only. After 2-2, the next chance is 3-2.'}</p><p>Midsem ${h(c.midsem || 'not listed')}. Compre ${h(c.compre || 'not listed')}.</p>${M.b ? dayLines(c).map(l => `<p>${h(l)}.</p>`).join('') : ''}${c.tags.styles.length ? `<small>Likely assessment, judged from the title: ${c.tags.styles.map(x => STYLES[x].toLowerCase()).join(', ')}.</small>` : ''}</section></div>`;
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
  career: v => redo(() => { S.career = v; S.picks = null; }), more: () => { UI.more = true; put('#fit', fitBlock()); },
  plan: v => redo(() => { if ((v === 'mba') !== (S.plan === 'mba')) S.field = ''; S.plan = v; S.picks = null; }), field: v => redo(() => { S.field = v; S.picks = null; }), moref: () => { UI.moref = true; put('#study', studyBlock()); },
  again: () => { redo(() => { S.done = false; }); scrollTo(0, 0); },
  turn: (v, el) => { const t = el.dataset.t, x = picks().find(p => p.t === t), n = x.list[x.list.indexOf(x.c) + +v]; if (n) { UI.turned[t] = true; S.picks = { ...S.picks, [t]: n.no }; const was = $('.fold')?.open; save(); render(); if (was) $('.fold').open = true; } },
  take: v => { const c = byNo(v); if (Object.entries(S.picks).some(([t, n]) => t !== c.type && byNo(n)?.project)) return toast('Only one project a semester'); redo(() => { S.picks = { ...S.picks, [c.type]: c.no }; }); toast(`Added as your ${c.type}`); },
  undo: () => redo(() => { S.picks = null; UI.pi = 0; }),
  pmore: () => { UI.pi++; render(); },
  pnext: (_, el) => { const t = el.dataset.t, a = M.proj.filter(c => c.type === t), i = a.findIndex(c => c.no === S.picks[t]); redo(() => { S.picks = { ...S.picks, [t]: a[(i + 1) % a.length].no }; }); },
  mail: async v => { const c = byNo(v); try { await navigator.clipboard.writeText(mail(c, c.project.profs[0])); toast('Email copied'); } catch { toast('Your browser blocked copying'); } },
  copy: async () => { const t = 'My electives\n' + picks().filter(x => x.c).map(x => `${x.t}: ${id(x.c)} ${x.c.project ? 'Study Project, ' : ''}${x.c.title}`).join('\n') + '\n' + location.href.split('#')[0]; try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast('Your browser blocked copying'); } },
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
  if (d.f) { S[d.f] = el.value; if (d.f === 'want') S.goal = E.readWant(S.want).goal || S.goal; if (d.f === 'code') { S.base = null; UI.edit = false; } S.picks = null; model(); save(); 
    if (d.f === 'code') { put('#cdc', cdcBox()); put('#fit', fitBlock()); put('#study', studyBlock()); }
    if (d.f === 'want') { put('#goals', goalChips()); put('#want', wantNote()); put('#fit', fitBlock()); }
    if (d.f === 'career' || d.f === 'field') for (const b of document.querySelectorAll(`[data-a=${d.f}]`)) b.setAttribute('aria-pressed', b.dataset.v === el.value.trim());
  }
  else if ('q' in d) { UI.q = el.value; UI.n = 5; $('#list').innerHTML = found(); }
  else if (d.calc) { const r = M.curves(openNo)[+d.calc], v = el.value.trim(); $('#gc' + d.calc).innerHTML = calc(r, h, v); $('#cv' + d.calc).innerHTML = curve(r, h, v !== '' && +v >= 0 && +v <= r.max ? +v : null); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (!db) return;
  if (e.target.id === 'home') {
    const g = +S.cgpa, m = !M.b ? 'Enter your branch code, such as A4 or A7.' : !(g > 0 && g <= 10) ? 'Enter your CGPA, up to 10.' : marks() && !S.good.length ? 'Pick at least one thing you score well in.' : !marks() && !E.careerTopics(S.career).main.length ? 'Pick a career path, or name a field such as finance or robotics.' : S.plan && !E.studyTopics(S.plan, S.field).main.length ? 'Pick the field you want to study further, or type a subject such as robotics.' : '';
    if (m) { $('#msg').innerHTML = `<p class="note no">${m}</p>`; return; }
    UI.turned = {}; UI.pi = 0; redo(() => { S.done = true; S.picks = null; }); scrollTo(0, 0);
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
  S.goal = ($('#f-want')?.value && E.readWant(S.want).goal) || S.goal;
  applyImport(S.imported); model(); render(); document.documentElement.className = '';
  try { book = (await (await fetch('data/grading.json', { cache: 'no-cache' })).json()).records; if (book.length) { model(); if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) render(); } } catch { /* grades are optional */ }
}
start();
