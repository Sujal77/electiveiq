// Branch code, CGPA and career path in; one DEL, one HUEL and one OPEL out. Everything else opens only when asked for.
import * as E from './engine.js';
import { TOPICS, STYLES, SKILLS, GOALS, CAREERS, COMMON, PLANS, PLAN_AS, FIELDS, MBA_FIELDS, DAY, GRADES, FACTORS } from './taxonomy.js';
import { parseAny } from './importer.js';
import { CLIENT_ID, locked, me, button, signOut } from './signin.js';
import { course, scene, leave, between, mark, line } from './motion.js';

const $ = s => document.querySelector(s), h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), T = ['DEL', 'HUEL', 'OPEL'], KEY = 'electiveiq.v2';
const FRESH = { code: '', cgpa: '', career: '', careers: [], goal: 'balanced', sem: '2-2', cred: null, added: [], evs: null, taken: [], proj: 'maybe', applied: false, topicBy: 'find', topic: '', topicDept: '', deptSet: false, topicProf: '', explore: '', pin: '', cmp: { a: [], b: [] }, want: '', avoid: '', strong: '', note: '', rev: [], plan: '', field: '', good: [], done: false, base: null, imported: null };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let S = { ...FRESH, ...read() }, all, db, M, openNo;
if (CAREERS.some(c => c.name === S.career)) { S.careers = [...new Set([...S.careers, S.career])]; S.career = ''; } // saved before several could be picked
const UI = { cell: null, why: [], adding: false, aq: '', amsg: '', deg: null, more: false, moref: false, edit: false, q: '', n: 5, sug: {}, clash: 0 };
/** Every career path as one text: the ones picked, then the one typed. */
const paths = () => [...S.careers, S.career.trim()].filter(Boolean).join(', ');
/** What the comment at the end asks for. Wishes in it count like the ones in the blanks. */
const noted = () => ({ ...E.readWant(S.note), times: E.readTimes(S.note) });
const said = () => E.readBlanks(S.want, S.avoid, marks() ? '' : S.strong), typed = () => (S.want + S.avoid + (marks() ? '' : S.strong)).trim();
const marks = () => ['cgpa', 'light'].includes(S.goal);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage may be blocked */ } };
/** #home is the start page, #find-1 to #find-5 the questions, #find the result, so the phone's back button works between them. */
const route = () => { const x = location.hash.slice(1); if (locked() && x !== 'info' && x !== 'data') return 'home'; return x === 'data' ? 'info' : /^find(-[1-5])?$/.test(x) ? 'find' : ['courses', 'compare', 'review', 'minors', 'info'].includes(x) ? x : 'home'; };
const go = x => { if (location.hash === '#' + x) { render(); scrollTo(0, 0); } else location.hash = x; };
const byNo = n => M.map.get(n);

/* ---------- model ---------- */
const degName = k => all.branches[k].name.replace(/^(B\.E\.|M\.Sc\.) /, '');
/** The electives a degree asks for, in the order they are shown: type, requirement, and in a dual degree whose DELs they are. */
const REQ = () => (M.dual ? [['HUEL', 'h'], ['DEL', 'd', degName(M.b.dual[0])], ['DEL', 'e', degName(M.b.dual[1])], ['OPEL', 'o']] : [['HUEL', 'h'], ['DEL', 'd'], ['OPEL', 'o']]);
/** Which requirement a course of this type counts towards. In a dual degree, a DEL on both lists goes to the degree with DELs left. */
const reqs = (c, t = M.type(c)) => (t === 'DEL' ? E.halves(c, M.b, db) : t === 'HUEL' ? ['h'] : ['o']);
const req = (c, t) => { const l = reqs(c, t), e = M.plan?.known && M.plan.electives; return (e && l.find(k => e[k] > 0)) || l[0] || 'd'; };
/** "DEL", or "DEL for Mechanical" in a dual degree. */
const typeOf = (c, t = M.type(c)) => { const l = t === 'DEL' && M.dual ? reqs(c, t) : []; return l.length ? `DEL for ${l.map(k => degName(M.b.dual[k === 'd' ? 0 : 1])).join(' or ')}` : t; };
/** The semester n after this one, or '' when classes are over by then. */
const nextSem = n => (M.b?.dual ? [...E.SEMS, '5-1'] : E.SEMS.slice(0, 5))[E.SEMS.indexOf(S.sem) + n] || '';
/** A first-year course being repeated: we know its units but not its hours. */
const bare = n => ({ no: n, title: all.names[n], U: all.units[n], sections: [], midsem: '', compre: '', prereq: null, dept: n.split(' ')[0], bare: true, tags: { topics: [], skills: [], styles: [] } });
/** The blanks and the comment together. A refusal in either one wins. */
function wishes() {
  if (!(S.want + S.avoid + S.note).trim()) return null;
  const a = said(), n = noted(), sum = {}; for (const s of ['like', 'avoid']) sum[s] = Object.fromEntries(['topics', 'skills', 'styles'].map(k => [k, [...new Set([...a[s][k], ...n[s][k]])]]));
  for (const k in sum.like) sum.like[k] = sum.like[k].filter(x => !sum.avoid[k].includes(x));
  return { ...a, ...sum };
}
function model() {
  const code = E.branchOf(S.code, all); db = E.atSem(E.moveEvs(all, code, S.evs), S.sem);
  const b = db.branches[code], courses = db.courses, dual = !!b?.dual;
  const map = new Map(courses.map(c => [c.no, c])), put = n => { if (!map.has(n) && all.first.includes(n)) map.set(n, bare(n)); return map.get(n); };
  const cdc = b ? (S.base || b.preset).map(n => map.get(n)).filter(Boolean) : [], added = b ? S.added.map(put).filter(c => c && !cdc.includes(c)) : [], base = [...cdc, ...added];
  const p = { cgpa: S.cgpa, year: +S.sem[0], career: marks() ? '' : paths(), priority: S.goal, strengths: marks() ? S.good : said().good, want: wishes(), times: S.note.trim() ? noted().times : null, workload: noted().goal === 'light' ? 'light' : null, study: S.plan && S.field.trim() ? { plan: S.plan, field: S.field } : null, explore: howTopic() === 'find' ? S.explore : '', topic: hasTopic() ? { title: S.topic, dept: S.topicDept, prof: S.topicProf } : null }, inBase = new Set(base.map(c => c.no));
  const scored = new Map(courses.map(c => [c.no, E.scoreCourse(c, p, [])]));
  const now = base.map(c => c.no), pre = c => E.prereqStatus(c, code, db, now, S.taken);
  const type = c => c.project ? (canProject() ? c.type : null) : (inBase.has(c.no) ? null : E.electiveType(c, code, db)), by = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of courses) { const t = type(c); if (t && !S.taken.includes(c.no) && pre(c).state !== 'missing' && E.fits(base, c).ok) by[t].push(c); }
  for (const t of T) by[t].sort((x, y) => scored.get(y.no).score - scored.get(x.no).score);
  const proj = (canProject() || ideas()) && b ? projects(code, p) : [], best = proj.slice(0, 3), pin = proj.findIndex(x => x.c.no === S.pin); if (pin > 0) proj.unshift(...proj.splice(pin, 1)); for (const x of proj) { map.set(x.c.no, x.c); scored.set(x.c.no, x.s); }
  const repeats = b ? added.filter(c => b.before.includes(c.no) || all.first.includes(c.no)) : [], untimed = b ? b.untimed.filter(n => !S.base?.length || b.untimed.includes(n)) : [];
  M = { best, proj: proj.map(x => x.c), code, b, map, base, cdc, added, repeats, untimed, p, scored, type, by, pre, dual, plan: b && E.creditPlan(b, db, S.sem, S.cred), cap: E.LIMIT - untimed.reduce((n, x) => n + all.units[x], 0) };
}
/** The student has already decided what their project is about. */
/** Whether the project is the student's own topic or one we find. Once applications close there is nothing to choose: whoever applied has a topic, and the rest are looking. */
const howTopic = () => (projectsShut() ? (S.applied ? 'own' : 'find') : S.topicBy);
const hasTopic = () => howTopic() === 'own' && (S.proj !== 'no' || ideas()) && !!S.topic.trim();
/** The department whose professors work on a topic, or '' when its words don't settle it. Needs the words that load with the course details. */
let index = null;
const deptOf = text => (about?.words ? E.topicDept(text, index ||= E.topicIndex(about.words), E.projectHome(all.branches[E.branchOf(S.code, all)] || all.branches.A4)) || '' : '');
/** Until the student picks the department themselves, it follows the topic. */
const followTopic = () => { if (!S.deptSet) S.topicDept = S.topic.trim() ? deptOf(S.topic) : ''; };
/** The projects to show. The student's own words decide: their topic alone, or the listed areas close to what they typed, or else what they typed as a topic of its own. */
function projects(code, p) {
  if (howTopic() === 'own') return hasTopic() && S.topicDept ? E.projectsFor(code, db, p) : [];
  const all = E.projectsFor(code, db, p); if (S.explore.trim().length < 3) return all;
  const near = all.filter(x => x.wish > Math.max(.3, .6 * all[0].wish)), dept = deptOf(S.explore), mine = near.filter(x => !dept || x.c.dept === dept || x.wish > .5); if (mine.length) return mine;
  return dept ? E.projectsFor(code, db, { ...p, explore: '', topic: { title: S.explore, dept, prof: '' } }) : near;
}
/** Projects start in 2-2. */
const today = () => new Date().toLocaleDateString('en-CA'), day = (iso, wd = true) => new Date(iso + 'T12:00').toLocaleDateString('en-IN', { ...(wd && { weekday: 'long' }), day: 'numeric', month: 'long' });
/** Projects for the coming semester had to be applied for by a date that has passed, so only a student who did that can count on one. */
const projectsShut = () => today() > all.dates.projects;
const canProject = () => !projectsShut() || S.applied;
/** Too late for this semester, but they can look for one for the next. These are shown to talk to a professor about, never as part of this semester. */
const ideas = () => projectsShut() && !S.applied && (S.sem[0] !== '4' || !!all.branches[E.branchOf(S.code, all)]?.dual);
/* ---------- the comparison: two columns that only the student fills ---------- */
const SIDE = { a: 'Option A', b: 'Option B', r: 'Review' };
/** Credits free this semester after the compulsory courses. */
const room = () => M.cap - M.base.reduce((n, c) => n + (c.U || 0), 0);
const cr = n => `${n} credit${n === 1 ? '' : 's'}`, sumU = cs => cs.reduce((n, c) => n + (c.U || 0), 0);
/** How many more courses the credits left can hold: the smallest electives that fit in the week are counted first, so a 2-credit course can open one more row. */
const roomFor = new WeakMap();
function moreRows(cs) {
  if (!roomFor.has(M)) roomFor.set(M, { pool: ['HUEL', 'DEL', 'OPEL'].flatMap(t => M.by[t]).sort((a, b) => a.U - b.U) });
  const memo = roomFor.get(M), key = 'k' + cs.map(c => c.no).sort().join(), left = room() - sumU(cs); if (key in memo) return memo[key];
  const got = []; let u = left;
  for (const c of memo.pool) { if (c.U > u) break; if (!inColumn(c, [...cs, ...got]) && E.fits([...M.base, ...cs, ...got], c).ok) { got.push(c); u -= c.U; } }
  return memo[key] = Math.min(Math.max(got.length, left >= 3 || !cs.length ? 1 : 0), Math.max(0, 6 - cs.length)); // six electives is more than anyone takes
}
/** The courses of one column: what was chosen, and an empty row for every course that can still be added. */
const column = k => {
  if (k === 'r') return [null];
  const a = (S.cmp?.[k] || []).map(no => { const c = no && byNo(no); return c && M.type(c) ? c : null; }), cs = a.filter(Boolean), n = cs.length + moreRows(cs);
  while (a.length > n) a.splice(a.lastIndexOf(null), 1);
  while (a.length < n) a.push(null);
  return a;
};
/** Why a course goes over the credits left next to the rest of its column, or ''. */
const over = (c, rest) => { const u = Math.max(0, room() - sumU(rest)); return c.U > u ? `Needs ${cr(c.U)}, but you have ${u} left` : ''; };
const filled = k => column(k).filter(Boolean);
const setCell = (k, i, no) => { const a = column(k).map(c => c?.no || null); a[i] = no; S.cmp = { ...S.cmp, [k]: a }; save(); };
/** One column as numbers for the table. */
const stats = cs => E.mixStats({ slots: cs.map(c => ({ t: M.type(c), no: c.no, k: reqs(c), u: c.U })), project: cs.some(c => c.project) }, cs, { scored: M.scored, base: M.base, plan: M.plan, w: E.mixWeights(M.p), used: M.base.reduce((a, c) => a + (c.U || 0), 0) });
const named = t => t.replace(/\b[A-Z]{2,5} F\d{3}\b/g, n => byNo(n)?.title || n);
/** Why a course cannot be taken with the CDCs and the rest of its column, or ''. */
const inColumn = (c, rest) => rest.some(x => x.no === c.no || x.same === c.no || (c.same && c.same === x.no));
function blocked(c, rest) {
  if (c.project) return rest.some(x => x.project) ? 'Only one project a semester' : '';
  const f = E.fits([...M.base, ...rest], c); if (!f.ok) return named(f.reason);
  const p = M.pre(c); return p.state === 'missing' ? `Needs ${p.needs.filter(n => !n.ok).map(needText).join(' and ')} first` : '';
}
/** Everything that stops a column from being taken as it is. */
function problems(cs) {
  const out = cs.map((c, i) => [c, blocked(c, cs.slice(0, i))]).filter(x => x[1]).map(([c, t]) => `${c.title}: ${E.low(t)}`), u = sumU(cs);
  if (u > room()) out.push(`${cr(u)}, but you have ${Math.max(0, room())} free under the ${E.LIMIT}-credit limit`);
  return out;
}

/* ---------- pieces ---------- */
const id = c => c.no.split(':')[0], hoursOf = c => db.projects.depts[c.dept].hours;
const needText = n => n.names.map(x => x.t).join(' or ');
const WHEN = { FN: 'morning', AN: 'afternoon' }, half = t => WHEN[t.slice(0, 2)] || t, MON = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** Exams that share a date with another course in the student's semester. */
const dayLines = c => E.sameDay(c, M.base).map(d => {
  const [a, b] = d.date.split('/'), x = d.kind === 'midsem' ? 'Midsem' : 'Compre';
  return `${x} is the same day as ${d.with.map(w => `${w.title} (${half(w.time) === half(d.time) ? w.time : half(w.time)})`).join(' and ')}: ${E.dated(a, b)}, ${d.with.some(w => half(w.time) === half(d.time)) ? d.time : half(d.time)}`;
});
function pastBlock(c) {
  const p = c.past;
  return `<p class="facts">${p.g ? `The average student got ${/^A/.test(p.g) ? 'an' : 'a'} <b>${h(p.g)}</b>. ` : ''}${p.up != null ? `An A began <b>${Math.abs(p.up)}% ${p.up < 0 ? 'below' : 'above'}</b> the average.` : ''}</p><p>${p.n > 1 ? `From the latest of ${p.n} semesters on record` : 'From the only semester on record'}. A high past grade doesn’t mean the course is easy.</p>`;
}
/** One line of a course page that opens for the details, with a short answer on the right where there is one. */
const fold = (t, body, side = '') => `<details class="fold"><summary>${t}${side ? ` <small>${side}</small>` : ''}</summary><div class="stackv">${body}</div></details>`;
function preBlock(c) {
  const p = M.pre(c), src = `<a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">official list</a>`;
  const says = n => (!M.b ? '' : n.own ? '' : n.ok ? (n.co ? 'done or taken alongside' : 'done') : n.doing ? `you study this in ${S.sem}, so take the course later` : n.co ? 'must be done before or alongside' : `not done by ${S.sem}`);
  if (p.state === 'none') return '<p class="frow">Prerequisites <small>None</small></p>';
  return fold('Prerequisites', `${p.needs.length ? `<ul class="why">${p.needs.map(n => `<li${M.b && !n.ok ? ' class="w"' : ''}>${n.names.map(x => `${h(x.t)} (${h(x.no)})`).join(' or ')}${says(n) ? ': ' + says(n) : ''}</li>`).join('')}</ul>` : `<p>This course has no entry in the ${src}.</p>`}`, !p.needs.length ? 'Not listed' : !M.b || p.needs.some(n => n.own) ? '' : p.state === 'met' ? 'Done' : 'Not done yet');
}
const PART = { mid: 'Midsem', comp: 'Compre', quiz: 'Quizzes and tests', tut: 'Tutorial tests', lab: 'Lab', asg: 'Assignments', proj: 'Project', pres: 'Presentations', part: 'Class participation', cont: 'Work through the semester' }, BOOK = { c: 'closed book', o: 'open book', b: 'partly open book' };
const SHORT = { mid: 'midsem', comp: 'compre', quiz: 'quizzes', tut: 'tutorial tests', lab: 'lab', asg: 'assignments', proj: 'project', pres: 'presentations', part: 'participation', cont: 'coursework' };
/** What the marks were made of, from the course's own handout: one bar, exams dark. A part too narrow for its name on a phone is named below the bar. */
function howBlock(c) {
  if (!c.how) return c.tags.styles.length ? `<section><h2>How it’s marked</h2><p>We don’t have its handout. Going by the title, expect ${E.low(c.tags.styles.map(x => STYLES[x].toLowerCase()).join(', '))}.</p></section>` : '';
  const [parts, book] = c.how, exam = k => k === 'mid' || k === 'comp', wide = ([k, n]) => n * 3.2 - 12 >= Math.max(...SHORT[k].split(' ').map(w => w.length)) * 7.2, rest = parts.filter(x => !wide(x));
  const rule = parts.filter(([k]) => exam(k)).map(([k]) => [SHORT[k], BOOK[book[+(k === 'comp')]]]).filter(x => x[1]), same = rule.length > 1 && rule[0][1] === rule[1][1];
  const books = same ? `Both exams are ${rule[0][1]}.` : rule.map(([k, b], i) => `${i ? 'the' : 'The'} ${k} is ${b}`).join(' and ') + (rule.length ? '.' : '');
  return `<section><h2>How it’s marked</h2><div class="split">${parts.map(x => `<span class="${exam(x[0]) ? 'ex' : ''}" style="flex-grow:${x[1]}" title="${x[1]}% ${PART[x[0]]}">${wide(x) ? `<b>${x[1]}%</b> ${SHORT[x[0]]}` : x[1] > 8 ? `<b>${x[1]}%</b>` : ''}</span>`).join('')}</div><p>${rest.length ? `The rest is ${rest.map(([k, n]) => `${n}% ${SHORT[k]}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}. ` : ''}${books}</p><small>From the <a href="${h(all.links.handouts)}" target="_blank" rel="noopener">first semester 2026-27 handout</a>. The instructor can change it, so check the new one.</small></section>`;
}
const examShare = c => c.how[0].reduce((a, [k, n]) => a + (k === 'mid' || k === 'comp' ? n : 0), 0);
/** Where to study it from. Both sites need a BITS sign-in and have no page per course that we could link to. */
const studyFrom = c => fold('Notes and past papers', `<p>Search for <b>${h(c.no)}</b> on <a href="${h(all.links.studydeck)}" target="_blank" rel="noopener">StudyDeck</a> for notes and in the <a href="${h(all.links.papers)}" target="_blank" rel="noopener">library’s past papers</a>. Both ask for your BITS sign-in.</p>`);
const oc = n => (n === 12 ? '12\u00a0noon' : n > 12 ? `${n - 12}\u00a0pm` : `${n}\u00a0am`);
/** A section's hours as a student would say them: "Mon, Wed, Fri 2 pm" or "Thu 2 to 4 pm". Hour 1 starts at 8 am. */
function hours(s) {
  const by = {}, say = new Map(); for (const x of s.slots) (by[x.d] ||= []).push(x.h + 7);
  for (const [d, a] of Object.entries(by)) {
    const runs = []; for (const x of a.sort((p, q) => p - q)) { const e = runs.at(-1); if (e?.[1] === x) e[1]++; else runs.push([x, x + 1]); }
    const t = runs.map(([x, y]) => (y - x < 2 ? oc(x) : `${x < 12 === y < 12 ? (x > 12 ? x - 12 : x) : oc(x)} to ${oc(y)}`)).join(' and '); say.set(t, [...(say.get(t) || []), DAY[d]]);
  }
  return [...say].map(([t, d]) => `${d.join(', ')} ${t}`).join('; ');
}
function week(sol) {
  const at = {}; let max = 10; for (const k of sol) for (const x of k.section.slots) { at[x.h + '-' + x.d] = k; max = Math.max(max, x.h); }
  let o = '<span></span>' + DAY.map(d => `<span class="d">${d}</span>`).join('');
  for (let r = 1; r <= max; r++) { o += `<span class="n">${r}</span>`; for (let d = 0; d < 6; d++) { const k = at[r + '-' + d], c = k && byNo(k.no); o += c ? `<span class="t on ${M.type(c) || 'CORE'}" title="${h(c.title)} ${h(k.section.id)}">${h(c.no).replace(' ', '<br>')}</span>` : '<span class="t"></span>'; } }
  const some = sol.filter(k => byNo(k.no)?.sections.filter(x => x.kind === k.kind).length > 1);
  return `<div><div class="week" role="group" aria-label="Weekly timetable">${o}</div>${some.length ? `<small class="used">Sections in this week: ${some.map(k => `${h(k.no)} ${h(k.section.id)}`).join(', ')}.</small>` : ''}</div>`;
}
const WHOLE = new Map();
/** The student's own week for the start page: their CDCs where the timetable puts them, and up to five pairs of suggestions that really fit beside them. */
function myWeek() {
  if (locked() || !S.done || !M.b) return null; if (WHOLE.get('for') === M) return WHOLE.get('week');
  const sol = E.solve(M.base), rm = room(), out = []; WHOLE.set('for', M).set('week', null); if (!sol.ok) return null;
  const pins = Object.fromEntries(sol.picks.map(k => [k.no + ':' + k.kind, k.section.id])), own = new Set(M.base.map(c => c.no));
  const good = t => M.by[t].filter(c => c.U <= rm && !blocked(c, [])).slice(0, 6), H = good('HUEL'), O = [...good('DEL'), ...good('OPEL')].sort((a, b) => M.scored.get(b.no).score - M.scored.get(a.no).score);
  const at = (cs, list) => { const w = E.solve([...M.base, ...cs], pins); if (w.ok && !E.examClashes([...M.base, ...cs]).some(e => cs.some(c => c.no === e.a || c.no === e.b))) list.push({ cs, w }); return w.ok; };
  const used = new Set(); for (const o of [...O, null]) { if (out.length > 4) break; const h1 = H.find(x => !used.has(x) && (!o || x.U + o.U <= rm)), cs = [h1, o].filter(Boolean); if (cs.length && at(cs, out)) used.add(h1); else if (o) at([o], out); }
  if (!out.length) return null;
  /** One box for each run of hours of a course on a day. */
  const runs = ks => { const l = []; for (const k of ks) for (const x of [...k.section.slots].sort((a, b) => a.d - b.d || a.h - b.h)) { const e = l.at(-1); if (e && e.k === k && e.d === x.d && e.h + e.n === x.h) e.n++; else l.push({ k, d: x.d, h: x.h, n: 1 }); } return l; };
  const core = runs(sol.picks), shows = out.map(({ cs, w }) => ({ picks: cs.map(c => ({ c, t: M.type(c), runs: runs(w.picks.filter(k => k.no === c.no && !own.has(k.no))) })) })), all = [...core, ...shows.flatMap(s => s.picks.flatMap(p => p.runs))];
  // One true thing about these CDCs, in handwriting: a day without any, a day that ends early or starts late, or how much is free.
  const FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], oclock = n => (n === 12 ? 'noon' : n > 12 ? n - 12 + ' pm' : n + ' am'), on = d => core.filter(x => x.d === d);
  const ends = FULL.map((_, d) => Math.max(0, ...on(d).map(x => x.h + x.n - 1))), low = Math.min(...ends), starts = FULL.map((_, d) => Math.min(...on(d).map(x => x.h), 99)), late = Math.max(...starts);
  const jot = !core.length ? 'No CDCs, so the week is yours' : !low ? `${FULL[ends.lastIndexOf(0)]} can be free of CDCs` : low <= 5 ? `${FULL[ends.lastIndexOf(low)]} CDCs can end by ${oclock(8 + low)}` : late >= 3 ? `${FULL[starts.lastIndexOf(late)]} CDCs can start at ${oclock(7 + late)}` : `${45 - core.filter(x => x.d < 5).reduce((n, x) => n + x.n, 0)} free hours a week for electives`;
  const week = { jot, days: Math.max(5, ...all.map(x => x.d + 1)), hours: Math.max(8, ...all.map(x => x.h + x.n - 1)), week: core.map(x => [x.k.no, byNo(x.k.no).U, x.d, x.h, x.n]), shows,
    notes: s => s.picks.map(({ c, t }, i) => `<button class="${t}" style="--i:${i}" data-a="open" data-v="${h(c.no)}"><b>${t}</b> ${h(c.title)}</button>`).join('') };
  WHOLE.set('week', week); return week;
}
/** Courses the student can add: repeats first, then anything else that runs this semester. */
function addable(q) {
  const code = q.replace(/\s+/g, '').toLowerCase(), hit = (n, t) => n.replace(' ', '').toLowerCase().includes(code) || t.toLowerCase().includes(q.trim().toLowerCase()), have = new Set(M.base.map(c => c.no));
  const past = n => M.b.before.includes(n) || all.first.includes(n), a = [...db.courses.map(c => [c.no, c.title]), ...all.first.filter(n => !byNo(n)?.sections?.length).map(n => [n, all.names[n]])];
  return a.filter(([n, t]) => !have.has(n) && !M.untimed.includes(n) && hit(n, t)).sort((x, y) => past(y[0]) - past(x[0])).slice(0, 5).map(([n, t]) => ({ n, t, past: past(n) }));
}
/** Courses that are not in this semester's timetable, each with the semester it was last seen in. */
const absent = () => [...db.other.only.map(([no, title]) => ({ no, title, at: db.other.semester })), ...db.last.only.map(([no, title]) => ({ no, title, at: db.last.semester }))].filter(x => !db.courses.some(c => c.no === x.no));
const absentNote = x => `${x.title} isn’t in the ${S.sem} timetable. ${x.at === db.last.semester ? 'It last ran in' : 'It is in the one for'} ${x.at.replace(' Semester', ' semester').toLowerCase()}.`;
const addList = () => (UI.aq.trim().length < 2 ? '' : addable(UI.aq).map(x => `<button type="button" class="hit ${x.past ? 'OPEL' : 'CORE'}" data-a="add" data-v="${h(x.n)}"><b>${h(x.t)}</b><small>${h(x.n)}${db.units[x.n] ? ', ' + cr(db.units[x.n]) : ''}${x.past ? ', repeat' : ''}</small></button>`).join('') || `<small>${h((x => (x ? absentNote(x) : `No course like that runs in ${S.sem}.`))(absent().find(x => (x.no + ' ' + x.title).toLowerCase().includes(UI.aq.trim().toLowerCase()))))}</small>`);
function cdcList() {
  if (!S.code.trim()) return '';
  if (!M.b) return S.code.trim().length < 2 ? '' : `<div class="note stackv"><p>We don’t know that one. Type your branch’s name, or one of these codes:</p><ul class="codes">${Object.entries(all.branches).filter(([, b]) => !b.dual).map(([k, b]) => `<li><b>${k}</b> ${h(b.name.replace(/^(B\.E\.|M\.Sc\.) /, ''))}</li>`).join('')}</ul></div>`;
  const x = (c, on) => `<li><span>${h(c.title)}<small>${h(c.no)}${M.repeats.includes(c) ? ', repeat' : ''}</small></span><button type="button" data-a="${on}" data-v="${h(c.no)}" aria-label="Remove ${h(c.title)}">×</button></li>`, named = n => `${all.names[n] || db.names[n] || n} (${n})`, none = !M.cdc.length && !M.untimed.length, swap = (M.b.sem[S.sem] || []).some(n => ['ECON F211', 'MGTS F211'].includes(n));
  return `<div class="note stackv"><div class="row between"><b>${h(M.b.name)}</b>${none && !S.base ? '' : `<button type="button" class="inl" data-a="edit">${UI.edit ? 'Done' : 'See or edit'}</button>`}</div>${UI.edit && !none ? `<ul class="cdcs">${M.cdc.map(c => x(c, 'drop')).join('')}${M.untimed.map(n => `<li><span>${h(all.names[n] || db.names[n] || n)}<small>${h(n)}</small></span></li>`).join('')}</ul>` : `<p>${none ? `No CDCs left in ${S.sem}, only electives.` : `Your ${M.cdc.length + M.untimed.length} CDCs for ${S.sem} are already in.`}</p>`}${M.untimed.length ? `<small>${h(M.untimed.join(', '))}: hours aren’t in the timetable we have, so clashes with ${M.untimed.length > 1 ? 'them' : 'it'} aren’t checked.</small>` : ''}${UI.edit && !(none && !S.base) ? `<small>${none ? '' : 'Remove any you have already finished.'}${swap ? ` ${h(named('ECON F211'))} can be swapped with ${h(named('MGTS F211'))}.` : ''}</small><div class="row">${S.base ? '<button type="button" data-a="reset">Reset</button>' : ''}${swap ? ['ECON F211', 'MGTS F211'].filter(n => byNo(n) && !M.base.some(c => c.no === n)).map(n => `<button type="button" data-a="swap" data-v="${n}">Add ${h(named(n))}</button>`).join('') : ''}</div>` : ''}${M.b.note ? `<small>${h(M.b.note)}</small>` : ''}${M.dual ? `<small>${{ 2: `In second year you take only ${M.b.dual[0]} CDCs. ${M.b.dual[1]} CDCs start in 3-1.`, 3: `These are ${M.b.dual[0]} and ${M.b.dual[1]} CDCs together, as on the official dual degree chart.`, 4: `These are your ${M.b.dual[1]} CDCs. The ${M.b.dual[0]} ones are done by now.` }[S.sem[0]]}</small>` : ''}
${M.added.length ? `<p>You added:</p><ul class="cdcs">${M.added.map(c => x(c, 'unadd')).join('')}</ul>${M.added.some(c => c.bare) ? '<small>We don’t have class hours for first-year courses, so check those against your timetable.</small>' : ''}` : ''}
${UI.adding ? `<label class="add">Repeat or add a course<input id="f-add" data-add value="${h(UI.aq)}" type="search" placeholder="Course ID or name" autocomplete="off"></label><div id="addlist" class="stackv">${addList()}</div>` : `<div><button type="button" class="tag" data-a="adding">+ Repeat or add a course</button></div>`}${UI.amsg ? `<small class="warn" role="status">${h(UI.amsg)}</small>` : ''}</div>`;
}
/** Some of a batch finish EVS in 2-1 and the rest take it in 2-2. The chart's answer is picked until the student says otherwise. */
/** Whether the student said dual degree, or typed a code that is one. */
const isDual = () => (UI.deg ? UI.deg === 'dual' : M.dual);
const degChips = () => `${chip('deg', 'single', 'Single degree', !isDual())}${chip('deg', 'dual', 'Dual degree', isDual())}`;
/** One box for the code. The faint example in it shows how a single or a dual degree is written. */
function branchBlock() {
  const dual = isDual();
  return `<div class="stackv" role="group" aria-labelledby="dg"><span class="lab" id="dg">Single or dual degree?</span><div class="chips" id="deg">${degChips()}</div></div><div class="stackv"><label>Your branch<input id="f-code" data-f="code" value="${h(S.code)}" placeholder="${dual ? 'B1A1' : 'A1'}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label></div>`;
}
/** A new branch starts the semester's courses afresh. */
function newBranch(code) {
  S.code = code;
  S.base = null; S.added = []; S.cred = null; UI.edit = false; UI.adding = false; UI.amsg = '';
}
/** Half of a dual degree would load the wrong CDCs, so nothing is loaded until both codes are in. */
const halfDual = () => isDual() && !M.dual;
const cdcBox = () => (halfDual() ? (M.b ? `<small>That’s one degree. Add the other code too, such as ${h(M.code[0] === 'B' ? M.code + 'A4' : 'B1' + M.code)}.</small>` : S.code.trim().length > 3 ? '<small>We don’t know that code. Write the M.Sc. code and then the B.E. code, such as B1A4.</small>' : '') : lostHalf() + evsBlock() + cdcList());
/** Two codes were typed and only the first is one we know. */
const lostHalf = () => { const x = /^([AB][0-9A-Z])([AB][0-9A-Z])$/.exec(S.code.toUpperCase().replace(/[^0-9A-Z]/g, '')); return x && M.b && !M.dual ? `<p class="note">We don’t know ${h(M.code === x[1] ? x[2] : x[1])}, so this is only for ${h(M.b.name)}.</p>` : ''; };
function evsBlock() {
  if (!M.b || S.sem !== '2-2' || !E.hasEvs(M.b)) return '';
  const now = M.base.some(c => c.no === E.EVS);
  return `<div class="stackv" role="group" aria-labelledby="ev"><span class="lab" id="ev">Have you finished EVS in 2-1?</span><div class="chips">${chip('evs', '2-1', 'Yes', !now)}${chip('evs', '2-2', 'No, I have it now', now)}</div><small>Environmental Studies (${E.EVS}). Some do it in 2-1, others in 2-2.</small></div>`;
}
const and = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1');
/** Elective credits finished so far. The student types them, because only their performance sheet knows. */
function creditBox() {
  if (!M.b) return '';
  const n = { e: 0, ...M.b.need };
  return `<div class="stackv" role="group" aria-labelledby="el"><span class="lab" id="el">Elective credits done so far</span><small>Credits, not courses. Most electives are 3 credits. Your ERP performance sheet has the exact numbers. Not sure? Leave these empty.</small><div class="creds">${REQ().map(([t, k, of]) => `<label class="cred ${t}"><span>${t}s${of ? `<small>${h(of)}</small>` : ''}</span><span><input id="f-cr${k}" data-cr="${k}" value="${h(S.cred?.[k] ?? '')}" inputmode="numeric" maxlength="3" placeholder="0" autocomplete="off"><small>${n[k] ? `of ${n[k]}` : 'none needed'}</small></span></label>`).join('')}</div><p id="left" aria-live="polite">${leftLine()}</p>${S.taken.length ? `<div><button type="button" class="inl" data-a="untake">Show the ${S.taken.length} you marked as taken</button></div>` : ''}</div>`;
}
/** What is left of each requirement, in credits. */
function leftLine() {
  if (!M.plan?.known || !S.cred) return '';
  const e = M.plan.electives, l = REQ().filter(([, k]) => e[k] > 0).map(([t, k, of]) => `${e[k]} ${t}${of ? ` (${h(of)})` : ''}`);
  return l.length ? `<b>Credits left:</b> ${and(l)}.` : 'You’ve done all the electives your degree needs.';
}

/* ---------- form pieces, each redrawn on its own so typing is never interrupted ---------- */
const chip = (a, v, t, on) => `<button type="button" data-a="${a}" data-v="${h(v)}" aria-pressed="${on}">${h(t)}</button>`;
/** The student's own department first, then the common ones, then the rest. */
const ranked = list => { const d = M.b ? [...M.b.depts, E.projectHome(M.b)] : [], r = c => (c.d.some(x => d.includes(x)) ? 0 : COMMON.includes(c.name) ? 1 : 2); return [...list].sort((a, b) => r(a) - r(b)); };
const few = (list, n, cur) => { const a = ranked(list), top = a.slice(0, n); return [...top, ...a.filter(c => cur.includes(c.name) && !top.includes(c))]; };
const goalChips = () => GOALS.map(([k, t]) => chip('goal', k, t, S.goal === k)).join('');
/** Shows how each blank was understood, so a misreading can be corrected. */
function wantNote() {
  if (typed().length < 3) return '';
  const w = said(), yes = E.wantNames(w.like), no = E.wantNames(w.avoid), good = w.good.map(k => SKILLS[k].replace(/^[A-Z]/, x => x.toLowerCase())), out = [];
  if (yes.length) out.push(`Looking for: ${yes.join(', ')}.`);
  if (no.length) out.push(`Avoiding: ${no.join(', ')}.`);
  if (good.length) out.push(`Good at: ${good.join(', ')}.`);
  if (w.avoid.styles.includes('exams')) out.push('A project with a professor has no midsem or compre.');
  const lost = [[S.want, (x => x.goal || E.wantNames(x.like).length || E.wantNames(x.avoid).length)(E.readWant(S.want))], [S.avoid, no.length || w.goal], [marks() ? '' : S.strong, good.length]].filter(([t, ok]) => t.trim().length > 2 && !ok).map(([t]) => `“${t.trim()}”`);
  if (lost.length) out.push(`We couldn’t match ${lost.join(' or ')}. Try a subject or skill, such as finance or coding.`);
  return out.length ? `<small>${h(out.join(' '))}</small>` : '';
}
const blank = (k, t, eg) => `<label class="blank" id="b-${k}"><span>${t}</span><input id="f-${k}" data-f="${k}" value="${h(S[k])}" maxlength="100" placeholder="${eg}" autocomplete="off"></label>`;
function fitBlock() {
  if (marks()) return `<div class="stackv" role="group" aria-labelledby="sl"><span class="lab" id="sl">What do you score well in?</span><div class="chips">${Object.entries(SKILLS).map(([k, t]) => chip('good', k, t, S.good.includes(k))).join('')}</div></div>`;
  const c = x => chip('career', x.name, x.name, S.careers.includes(x.name)), groups = [...new Set(CAREERS.map(x => x.g))];
  return `<div class="stackv" role="group" aria-labelledby="cp"><span class="lab" id="cp">What do you want to do later? <small>pick a few if you’re not sure</small></span>${UI.more ? groups.map(g => `<small class="grp">${g}</small><div class="chips">${ranked(CAREERS.filter(x => x.g === g)).map(c).join('')}</div>`).join('') : `<div class="chips">${few(CAREERS, 5, S.careers).map(c).join('')}<button type="button" data-a="more">More</button></div>`}<input id="f-career" data-f="career" value="${h(S.career)}" placeholder="Something else? Type it" aria-label="Another career path" maxlength="100" autocomplete="off"></div>`;
}
function studyBlock() {
  const list = S.plan === 'mba' ? MBA_FIELDS : FIELDS, all = UI.moref || S.plan === 'mba';
  return `<div class="stackv" role="group" aria-labelledby="pl"><span class="lab" id="pl">Higher studies after BITS?</span><div class="chips">${PLANS.map(([k, t]) => chip('plan', k, t, S.plan === k)).join('')}</div></div>${S.plan ? `<div class="stackv"><label>${S.plan === 'maybe' ? '<span>Any field in mind? <small>optional</small></span>' : 'In which field?'}<input id="f-field" data-f="field" value="${h(S.field)}" placeholder="Type yours, or pick one" autocomplete="off"></label><div class="chips">${S.plan === 'maybe' ? chip('field', '', 'Nothing as of now', !S.field.trim()) : ''}${(all ? ranked(list) : few(list, 5, [S.field])).map(x => chip('field', x.name, x.name, S.field === x.name)).join('')}${all ? '' : '<button type="button" data-a="moref">More</button>'}</div></div>` : ''}`;
}
const PROJECT = [['yes', 'Yes'], ['no', 'No'], ['maybe', 'Show me both']];
const semBlock = () => `<div class="stackv" role="group" aria-labelledby="sm"><span class="lab" id="sm">Which semester are you planning?</span><div class="chips">${E.OPEN.map(x => chip('sem', x, x, S.sem === x)).join('')}</div>${S.sem === '4-2' && !M.dual ? '<small>For you if you do Practice School or a thesis in 4-1.</small>' : ''}</div>`;
/** What we make of the topic or the interest, redrawn while they type. */
function topicNote() {
  if (!M.b) return '';
  const counts = c => `counts as a${c.type === 'OPEL' ? 'n' : ''} ${c.type}`;
  if (howTopic() === 'own') {
    if (!hasTopic()) return '';
    if (!M.proj.length) return about?.words ? '<small>Choose the department your professor is in. It decides how the project counts.</small>' : '';
    const c = M.proj[0];
    return `<small>${S.deptSet ? '' : `We picked ${h(db.projects.depts[c.dept].name)} from your topic. Change it if your professor is in another one. `}${h(id(c))} ${counts(c)}.${c.dept === 'MGTS' ? ' We found no project course for Management in the Academic Bulletin, so ask the department what to register for.' : ''}</small>`;
  }
  const typed = S.explore.trim().length > 2, own = M.proj[0]?.project.chosen;
  if (!M.proj.length) return about?.words ? '<small>We couldn’t tell which department that belongs to. Describe it in a few more words.</small>' : '';
  return `${own ? `<small>That isn’t one of the areas the departments list, so here is your own topic. ${h(db.projects.depts[M.proj[0].dept].name)} professors are the ones to ask.</small>` : ''}<small class="grp">${own ? 'Your topic' : typed ? 'Closest to what you typed' : 'Best for you so far'}</small>${M.best.map(({ c }) => `<button type="button" class="hit PROJ" data-a="${ideas() ? 'open' : 'pin'}" data-v="${h(c.no)}" ${ideas() ? '' : `aria-pressed="${c === M.proj[0]}"`}><b>${h(c.title)}</b><small>${h(id(c))}, ${cr(c.U)}, ${counts(c)}</small></button>`).join('')}`;
}
const deptPick = () => `${S.topicDept ? '' : '<option value="">Choose one</option>'}${Object.entries(db.projects.depts).sort((a, b) => (a[1].name < b[1].name ? -1 : 1)).map(([k, d]) => `<option value="${k}" ${k === S.topicDept ? 'selected' : ''}>${h(d.name)}</option>`).join('')}`;
/** Choosing what the project is about: one we find, or the student's own topic. */
const aboutProject = () => `${projectsShut() ? '' : `<div class="chips">${chip('topicBy', 'find', 'Find one for me', howTopic() === 'find')}${chip('topicBy', 'own', 'I have a topic', howTopic() === 'own')}</div>`}
<div class="blanks">${howTopic() === 'own' ? blank('topic', 'My topic is', 'fatigue of 3D-printed parts') + `<label class="blank"><span>Department</span><select id="f-topicDept" data-f="topicDept">${deptPick()}</select></label>` + blank('topicProf', 'Professor', 'if you know who') : blank('explore', 'Interested in', 'drones, batteries')}</div><div id="topic" class="stackv" aria-live="polite">${topicNote()}</div>`;
function projectBlock() {
  const part = (id, t, body) => `<div class="stackv" role="group" aria-labelledby="${id}"><span class="lab" id="${id}">${t}</span>${body}</div>`;
  if (!projectsShut()) return part('pj', 'Taking a project (SOP)?', `<div class="chips">${PROJECT.map(([k, t]) => chip('proj', k, t, S.proj === k)).join('')}</div><small>3 credits with a professor, and no exams.</small>${S.proj === 'no' ? '' : aboutProject()}`);
  return part('pa', 'Have you applied for a project (SOP)?', `<div class="chips">${chip('applied', 'yes', 'Yes', S.applied)}${chip('applied', 'no', 'No', !S.applied)}</div>${ideas() || S.applied ? '' : `<small>Applications for ${S.sem} have closed.</small>`}`)
    + (S.applied ? part('pj', 'What is it about?', aboutProject()) : ideas() ? part('pj', 'Looking for one?', `<small>Applications for ${S.sem} have closed, so these are for ${nextSem(1)}. Tap one to see who to ask and an email you can send.</small>${aboutProject()}`) : '');
}
/* ---------- comparing mixes ---------- */
/** Hours a week a set of electives takes: classes, plus the project hours in the student guide. */
function weekly(cs) {
  let cls = 0, lo = 0, hi = 0, known = true;
  for (const c of cs) {
    if (c.project) { const n = (hoursOf(c)?.match(/\d+/g) || []).map(Number); if (n.length) { lo += Math.min(...n); hi += Math.max(...n); } else known = false; }
    else { const k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length; cls += Object.values(k).reduce((a, b) => a + b, 0); }
  }
  if (!known) return { sum: null, text: cls + lo ? `${cls + lo} hours and the project` : 'Not known', sub: 'The guide has no hours for projects in this department' };
  return { sum: cls + (lo + hi) / 2, text: `${cls + lo}${hi > lo ? ` to ${cls + hi}` : ''} hours`, sub: hi ? `${cls} in class plus study at home, ${lo}${hi > lo ? ` to ${hi}` : ''} on the project` : 'in class, plus study at home' };
}
/** The rows of the comparison: a question in plain words, each side's real value, and what the difference means. win: -1 left, 1 right, 0 level or not a matter of better. */
/** The load that a column leaves for later semesters. A compulsory course that was dropped has to be done later too. */
const after = m => E.laterLoad(M.plan, m.slots, M.plan ? M.plan.now - sumU(M.cdc) : 0);
function rows(A, B) {
  const n1 = x => (Number.isInteger(x) ? x : x.toFixed(1)), diff = (l, rr, less, say) => (l == null || rr == null || Math.abs(l - rr) < .01 ? 0 : (l < rr) === less ? -1 : 1);
  const who = w => (w < 0 ? SIDE.a : SIDE.b), fit = m => Math.round(m.part.fit * 100), wa = weekly(A.courses), wb = weekly(B.courses), f = diff(fit(A), fit(B), false), mixed = A.project !== B.project, w = mixed ? 0 : diff(wa.sum, wb.sum, true), e = diff(A.same, B.same, true);
  const grade = m => { const g = m.courses.filter(c => !c.project).map(c => c.past?.g), all = g.length && g.every(Boolean); return { v: all ? g.reduce((a, x) => a + GRADES[x], 0) / g.length : null, text: m.courses.map(c => `${h(id(c))}: <b>${c.project ? 'set by your professor' : h(c.past?.g || 'no record')}</b>`).join('<br>') }; }, ga = grade(A), gb = grade(B), g = diff(ga.v, gb.v, false);
  const days = m => m.courses.flatMap(c => E.sameDay(c, [...M.base, ...m.courses]).map(d => `${c.title} ${d.kind}, with ${d.with.map(x => x.title).join(' and ')}`)), cr = m => m.courses.reduce((a, c) => a + c.U, 0), d = cr(B) - cr(A), la = after(A), lb = after(B), lw = la ? diff(la.credits, lb.credits, true) : 0, now = m => `${m.units + E.LIMIT - M.cap} of ${E.LIMIT} credits this semester`;
  const cell = (v, sub, bar) => `<b>${v}</b>${bar != null ? `<i class="bar2" style="--p:${bar}%" aria-hidden="true"></i>` : ''}${sub ? `<small>${sub}</small>` : ''}`;
  return [
    ['How well does it suit you?', 'Out of 100, from your career, interests, strengths and priorities', cell(fit(A), '', fit(A)), cell(fit(B), '', fit(B)), f, f ? `${who(f)} is ${Math.abs(fit(A) - fit(B))} point${Math.abs(fit(A) - fit(B)) === 1 ? '' : 's'} higher` : 'Both suit you equally'],
    ['How much time a week?', 'For these electives only', cell(wa.text, wa.sub), cell(wb.text, wb.sub), w, mixed ? 'Hard to compare: class hours leave out study at home, project hours include everything' : wa.sum == null || wb.sum == null ? 'Project hours aren’t known for one of them' : w ? `${who(w)} takes about ${n1(Math.abs(wa.sum - wb.sum))} hour${Math.abs(wa.sum - wb.sum) === 1 ? '' : 's'} less` : 'Both take the same time'],
    ['Any two exams on one day?', 'With your compulsory courses or each other', cell(A.same ? `${A.same} day${A.same > 1 ? 's' : ''}` : 'None', h(days(A).join('; '))), cell(B.same ? `${B.same} day${B.same > 1 ? 's' : ''}` : 'None', h(days(B).join('; '))), e, e ? `${who(e)} has ${Math.abs(A.same - B.same)} fewer` : A.same ? 'The same number' : 'Neither has any'],
    ['What did the average student get?', 'Last time on record. It doesn’t mean the course is easy', `<span>${ga.text}</span>`, `<span>${gb.text}</span>`, g, ga.v == null || gb.v == null ? 'Not enough records to compare' : g ? `${who(g)} had the higher average grade` : 'The same average grade'],
    la ? ['How light do later semesters get?', 'Every elective you finish now is one less to fit in later', ...[[A, la], [B, lb]].map(([m, x]) => cell(`${n1(Math.round(x.credits * 10) / 10)} credits`, `a semester on average until ${M.dual ? '5-1' : '4-1'}, with ${x.left} elective credit${x.left === 1 ? '' : 's'} left. ${now(m)}`)), lw, lw ? `${who(lw)} leaves later semesters about ${(x => `${n1(x)} credit${x === 1 ? '' : 's'}`)(Math.round(Math.abs(la.credits - lb.credits) * 10) / 10)} lighter each, but means more work now` : 'Both leave the same for later'] :
    ['How many credits?', `More credits finish your degree sooner, but add work now${M.plan && !M.plan.known ? '. Add your <a href="#find-2">elective credits</a> to see later semesters too' : ''}`, cell(cr(A), `${A.units + E.LIMIT - M.cap} of ${E.LIMIT} credits with your CDCs`), cell(cr(B), `${B.units + E.LIMIT - M.cap} of ${E.LIMIT} credits with your CDCs`), 0, d ? `${who(d > 0 ? 1 : -1)} has ${Math.abs(d)} more` : 'The same credits'],
    ...([...A.courses, ...B.courses].some(c => c.how) ? [['How is it marked?', 'From last semester’s handouts', ...[A, B].map(m => `<span>${m.courses.map(c => `${h(id(c))}: <b>${c.project ? 'by your professor' : c.how ? `${examShare(c)}% midsem and compre` : 'no handout'}</b>`).join('<br>')}</span>`), 0, 'The rest is quizzes, labs, assignments and projects']] : [])
  ];
}
/** The working behind one row of the comparison, course by course. */
function because(i, m) {
  const block = (c, html) => `<div class="wc"><b>${h(c.title)}</b>${html}</div>`, li = a => (a.length ? `<ul class="why">${a.join('')}</ul>` : ''), all = [...M.base, ...m.courses];
  if (i === 0) return m.courses.map(c => { // the score taken apart: how much each thing counts, and how the course does on it
    const s = M.scored.get(c.no), w = s.weights, on = Object.keys(w).filter(k => w[k] > 0), sum = on.filter(k => s.factors[k] != null).reduce((a, k) => a + w[k], 0), known = on.filter(k => s.factors[k] != null).sort((a, b) => w[b] - w[a]), blank = on.filter(k => s.factors[k] == null), off = c.project?.chosen ? 0 : Math.round(known.reduce((a, k) => a + w[k] * s.factors[k], 0) / sum * 100) - s.score;
    return block(c, `<small>${s.score} out of 100${c.project?.chosen ? '. You chose this topic yourself, so it starts high' : ''}</small><div class="fx">${known.map(k => `<span>${FACTORS[k]}<small>counts ${Math.round(w[k] / sum * 100)}%</small></span><i class="bar2 ${s.factors[k] >= .65 ? 'hi' : s.factors[k] >= .4 ? 'mid' : 'lo'}" style="--p:${Math.round(s.factors[k] * 100)}%"></i><b>${Math.round(s.factors[k] * 100)}</b>`).join('')}</div>${off > 1 ? `<small>Then ${off} points come off, because ${s.times.length ? `it has ${s.times.join(' and ')}` : / F4/.test(c.no) && +S.sem[0] < 3 ? 'it is a 400-level course and you are in second year' : marks() && s.factors.grading == null ? 'it has no past grading on record' : 'it is a higher-level course'}.</small>` : ''}${li([...s.why.map(x => `<li>${h(x.t)}</li>`), ...s.watch.map(x => `<li class="w">${h(x)}</li>`)])}${blank.length ? `<small>Left out, because we don’t know: ${blank.map(k => E.low(FACTORS[k])).join(', ')}.</small>` : ''}`);
  }).join('');
  if (i === 1) return m.courses.map(c => { if (c.project) return block(c, `<small>${hoursOf(c) ? `${h(hoursOf(c))} hours a week, by the student guide. That includes reading, work and meetings` : 'Hours for this department aren’t in the guide'}.</small>`); const k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length; return block(c, `<small>${Object.entries(k).map(([a, n]) => `${n} ${{ L: 'lecture', T: 'tutorial', P: 'lab' }[a]} hour${n > 1 ? 's' : ''}`).join(', ')}. ${cr(c.U)}.</small>`); }).join('') + '<small>From the official timetable. Study at home isn’t measured, so it isn’t counted.</small>';
  if (i === 2) return m.courses.map(c => { if (c.project) return block(c, '<small>No midsem or compre.</small>'); const d = E.sameDay(c, all), one = k => `${k === 'midsem' ? 'Midsem' : 'Compre'} ${E.when(c[k])}`; return block(c, `<small>${one('midsem')}. ${one('compre')}.</small>${li(d.length ? d.map(x => `<li class="w">${x.kind === 'midsem' ? 'Midsem' : 'Compre'} shares the day with ${h(x.with.map(o => `${o.title} (${o.time.startsWith('FN') ? 'morning' : 'afternoon'})`).join(' and '))}</li>`) : ['<li>No other exam on those days</li>'])}`); }).join('');
  if (i === 3) return m.courses.map(c => { const p = c.past; return block(c, c.project ? '<small>Your professor grades the work, so there is no class average.</small>' : p ? `<small>Average grade ${h(p.g || 'not on record')}.${p.up != null ? ` An A began ${Math.abs(p.up)}% ${p.up < 0 ? 'below' : 'above'} the average.` : ''} ${p.n} semester${p.n > 1 ? 's' : ''} on record.</small>` : '<small>No grading on record, so it is left out rather than guessed.</small>'); }).join('') + `<small>Grades change with the professor and the class.</small>`;
  if (i === 5) return m.courses.map(c => block(c, c.project ? '<small>Your professor grades the work.</small>' : c.how ? `<small>${c.how[0].map(([k, n]) => `${PART[k]} ${n}%`).join(', ')}.</small>` : '<small>We have no handout for it.</small>')).join('');
  const p = M.plan, left = p?.known ? { ...p.electives } : null, NAME = { h: 'HUEL', d: M.dual ? `${degName(M.b.dual[0])} DEL` : 'DEL', e: M.dual ? `${degName(M.b.dual[1])} DEL` : 'DEL', o: 'OPEL' };
  return m.slots.map(x => { const c = byNo(x.no), own = [].concat(x.k), k = left && E.spend(left, x), t = typeOf(c, x.t); return block(c, `<small>${cr(c.U)}. ${!left ? `Counts as ${/^[AEIO]/.test(t) ? 'an' : 'a'} ${h(t)}` : !k ? 'Extra: you don’t need more of these' : own.includes(k) ? `Counts towards your ${h(NAME[k])} credits` : `Your ${h(NAME[own[0]])} credits are done, so it counts as an open elective`}.</small>`); }).join('') + (after(m) ? `<small>We take your remaining compulsory courses${M.plan.now > sumU(M.cdc) ? ', the ones you put off' : ''} and the elective credits left, and spread them over the ${after(m).sems} semester${after(m).sems === 1 ? '' : 's'} up to ${M.dual ? '5-1' : '4-1'}. Practice School isn’t counted.</small>` : '') + (left ? `<small>${Object.values(left).some(Boolean) ? `After this you would still need ${and(REQ().filter(([, k]) => left[k]).map(([, k]) => `${left[k]} ${h(NAME[k])} credits`))}.` : 'After this your electives are complete.'}</small>` : '');
}
/** The one thing that decided the overall match, and the best point of the side that lost. */
function decider(A, B, win) {
  const w = E.mixWeights(M.p), good = win < 0 ? A : B, bad = win < 0 ? B : A, d = E.MIXKEYS.filter(k => good.part[k] != null && bad.part[k] != null).map(k => [k, w[k] * (good.part[k] - bad.part[k])]).sort((a, b) => b[1] - a[1]);
  const hu = m => m.slots.some(x => x.t === 'HUEL'), say = { fit: 'suits you more', load: 'is lighter', exams: 'has fewer exams on shared days', grading: 'has higher past grades', degree: hu(good) && !hu(bad) && M.plan?.known && M.plan.electives.h ? 'includes a HUEL, which the official chart expects by second year' : good.courses.length !== bad.courses.length ? 'gets more of your electives done, so later semesters are lighter' : 'covers more of the electives you still need' };
  if (!d.length || d[0][1] <= 0) return '';
  return `Mainly because it ${say[d[0][0]]}${d.at(-1)[1] < -.5 ? `, even though the other one ${say[d.at(-1)[0]]}` : ''}.`;
}
/** Every search box works the same: a name or ID, "2 credits", or a topic when no course has that name. */
const search = (pool, q) => { if (!about) loadAbout(); return E.searchCourses(pool, q, { about: about?.courses, typeOf: M.type, rank: c => M.scored.get(c.no)?.score || 0, named: [...db.courses, ...absent()] }); };
/** What was understood from a search, in one line above the results. */
function searchNote(f) {
  if (f.by === 'all') return !f.hits.length ? '' : `${f.hits.length} ${f.type || (f.hits.every(x => M.type(x.c)) ? 'elective' : 'course')}${f.hits.length === 1 ? '' : 's'}${f.credits == null ? '' : ` of ${cr(f.credits)}`}, best match for you first.`;
  if (f.by === 'topic') return `No ${f.credits != null ? cr(f.credits).replace(/s$/, '').replace(' ', '-') + ' ' : ''}${f.type || (UI.cell ? 'elective' : 'course')} this semester is named “${f.text}”. ${f.hits.length === 1 ? 'This one covers' : 'These cover'} it.`;
  return '';
}
/** Electives that match what is being typed: any HUEL, DEL, OPEL or project of this semester, not only the suggested ones. */
function matches() {
  const { k, i, q } = UI.cell, rest = column(k).filter((c, n) => c && n !== i), here = column(k)[i], t = q.trim().toLowerCase();
  const pool = [...db.courses.filter(c => M.type(c) && c !== here && !(c.same && !c.no.toLowerCase().startsWith(t))), ...(k === 'r' || !canProject() || S.proj === 'no' || rest.some(c => c.project) ? [] : M.proj.filter(c => c !== here))];
  return search(pool.filter(c => !inColumn(c, rest)), q);
}
/** Before anything is typed: the best suggestions of each type that still fit with the rest of the column. */
function firstPicks() {
  const { k, i } = UI.cell, all = column(k), rest = all.filter((c, n) => c && n !== i); let n = 0;
  const l = ['HUEL', 'DEL', 'OPEL'].map(t => [t, M.by[t].filter(c => c !== all[i] && !inColumn(c, rest) && !S.rev.includes(k === 'r' ? c.no : '') && !blocked(c, rest) && (k === 'r' || !over(c, rest))).slice(0, 3)]).filter(x => x[1].length); if (!l.length) return '<p>None of your suggestions fit in the credits and hours left. You can still type any course.</p>';
  return `<p>Suggested for you. Or type a course, a topic, or “2 credits”.</p>${l.map(([t, cs]) => `<b class="ty ${t} gh">${t}s</b>${cs.map(c => option(c, n++, '', true)).join('')}`).join('')}`;
}
const option = (c, n, no, plain, why) => `<button id="sw${n}" role="option" tabindex="-1" data-a="put" data-v="${h(c.no)}" aria-selected="${n === UI.cell.at}"><b>${h(c.title)}</b><small>${plain ? '' : `<span class="ty ${M.type(c)}">${M.type(c)}</span> `}${h(id(c))}${c.project ? ', project' : ''}, <b>${cr(c.U)}</b>, suits you ${M.scored.get(c.no).score}/100</small>${why ? `<small class="wy1">${h(why)}</small>` : ''}${no ? `<small class="warn">${h(no)}</small>` : ''}</button>`;
function swaps() {
  const q = UI.cell.q.trim(); if (!q) return firstPicks();
  const f = matches(), l = f.hits, show = l.slice(0, UI.cell.n), note = searchNote(f); UI.cell.at = Math.min(UI.cell.at, show.length - 1);
  if (!l.length) {
    const named = a => f.text && a.find(c => E.nameLevel(c, f.text) > 1), cdc = named(M.base), off = named(absent());
    return `<p>${cdc ? `${h(cdc.title)} is one of your compulsory courses.` : off ? h(absentNote(off)) : f.credits != null && !f.text ? `No ${f.type || 'HUEL, DEL or OPEL'} in ${S.sem} has ${cr(f.credits)}.` : `No HUEL, DEL or OPEL in ${S.sem} matches “${h(q)}” by name or topic. Try a shorter word.`}</p>`;
  }
  return (note ? `<p>${h(note)}</p>` : '') + show.map(({ c, why }, n) => { const rest = column(UI.cell.k).filter((x, m) => x && m !== UI.cell.i); return option(c, n, blocked(c, rest) || (UI.cell.k === 'r' ? '' : over(c, rest)), false, why); }).join('') + (l.length > show.length ? `<button class="mo" tabindex="-1" data-a="swapMore">Show more (${l.length - show.length})</button>` : '');
}
/** One box: an empty field to type in, or the course that was chosen. */
function cell(k, i) {
  const c = column(k)[i], on = UI.cell?.k === k && UI.cell.i === i, n = k === 'r' ? '' : `, course ${i + 1}`;
  if (c && !on) return `<article class="ctile ${c.project ? 'PROJ' : M.type(c)}"><div class="ctl"><button class="cid" data-a="open" data-v="${h(c.no)}" aria-label="Details of ${h(c.title)}">${c.project ? 'Project' : M.type(c)}, <u>${h(id(c))}</u></button><button class="cx" data-a="clearCell" data-k="${k}" data-t="${i}" aria-label="Remove ${h(c.title)} from ${SIDE[k]}">×</button></div><button class="ct" data-a="editCell" data-k="${k}" data-t="${i}" aria-label="${h(c.title)}, ${cr(c.U)}. Type another course for ${SIDE[k]}">${h(c.title)}</button><p class="cu">${cr(c.U)}</p>${(no => (no ? `<p class="cw">${h(no.replace(/ \([^)]*\)/g, ''))}</p>` : ''))(blocked(c, column(k).filter((x, m) => x && m !== i)))}</article>`;
  return `<div class="cempty"><div class="cin"><input data-cell data-k="${k}" data-t="${i}" id="f-${k}${i}" maxlength="60" value="${on ? h(UI.cell.q) : ''}" placeholder="${k === 'r' ? 'Course, topic or credits' : 'Pick or type'}" role="combobox" aria-expanded="false" aria-controls="sw-${k}${i}" aria-autocomplete="list" aria-label="${SIDE[k]}${n}: course name, topic or credits" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><div class="swaps ${k}" id="sw-${k}${i}" role="listbox" aria-label="Matching courses"></div></div><small>${k === 'r' ? 'HUEL, DEL or OPEL' : `HUEL, DEL or OPEL, up to ${cr(Math.max(0, room() - sumU(column(k).filter((x, m) => x && m !== i))))}`}</small></div>`;
}
const drawCell = (k, i) => put(`#c-${k}${i}`, cell(k, i));
function drawSwaps() {
  const { k, i, at } = UI.cell, f = $(`#f-${k}${i}`), html = swaps(); if (!f) return; put(`#sw-${k}${i}`, html); f.setAttribute('aria-expanded', !!html);
  if (at >= 0 && $('#sw' + at)) { f.setAttribute('aria-activedescendant', 'sw' + at); $('#sw' + at).scrollIntoView({ block: 'nearest' }); } else f.removeAttribute('aria-activedescendant');
}
function closeCell() { if (!UI.cell) return; const { k, i } = UI.cell; UI.cell = null; drawCell(k, i); }
/** The verdict and the table, once both columns have something in them. */
function result() {
  const a = filled('a'), b = filled('b'), say = k => { const p = problems(filled(k)); return p.length ? `<p class="note no"><b>${SIDE[k]} doesn’t work yet.</b> ${p.map(h).join('. ')}.</p>` : ''; }, bad = ['a', 'b'].map(say).join('');
  if (!a.length || !b.length) return `${bad}<p class="verdict">${!a.length && !b.length ? 'Tap a box to see your suggestions, or type any course you like. Fill both sides and the comparison comes up here.' : `Now add a course to ${a.length ? SIDE.b : SIDE.a}.`}</p>${!a.length && !b.length && (myWeek()?.shows.length || 0) > 1 ? '<div class="row mid"><button data-a="tryTwo">Fill in our top two picks</button></div>' : ''}`;
  const key = l => l.map(c => c.no).sort().join(); if (key(a) === key(b)) return `${bad}<p class="verdict">Both columns have the same course${a.length > 1 ? 's' : ''}. Change one to compare.</p>`;
  return bad + table(stats(a), stats(b));
}
function table(A, B) {
  const l = rows(A, B), up = l.filter(x => x[4] > 0).length, down = l.filter(x => x[4] < 0).length, pa = problems(A.courses).length, pb = problems(B.courses).length;
  const win = Math.abs(A.score - B.score) < .005 ? 0 : A.score > B.score ? -1 : 1, part = [down && `${SIDE.a} is better on ${down}`, up && `${SIDE.b} ${down ? '' : 'is better '}on ${up}`].filter(Boolean).join(' and ');
  const head = pa && pb ? 'Neither works as it is' : pa || pb ? `Only ${pa ? SIDE.b : SIDE.a} works as it is` : win ? `${win < 0 ? SIDE.a : SIDE.b} suits you better` : 'They are about equal overall';
  return `<p class="verdict"><b>${head}.</b> ${win && !pa && !pb ? decider(A, B, win) + ' ' : ''}${part ? `Of the first five below, ${part}.` : 'The first five below come out level.'}</p><div class="row mid"><button data-a="whyAll">${UI.why.length === l.length ? 'Hide the details' : 'Why? Show the details'}</button></div>
<div class="crow"><div class="chead">${[-1, 1].map(k => { const n = l.filter(r => r[4] === k).length, o = l.filter(r => r[4] === -k).length; return `<div class="${n > o ? 'win' : n < o ? 'dim' : ''}"><b>${k < 0 ? SIDE.a : SIDE.b}</b><small>${n ? `better on ${n} of 5` : 'better on none'}</small></div>`; }).join('')}</div>${l.map(([q, sub, x, y, w, say], i) => `<section><div class="cq"><h3>${q}</h3><small>${sub}</small></div><div class="cv ${w < 0 ? 'win' : w > 0 ? 'dim' : ''}">${x}${w < 0 ? '<em>Better</em>' : ''}</div><div class="cv r ${w > 0 ? 'win' : w < 0 ? 'dim' : ''}">${y}${w > 0 ? '<em>Better</em>' : ''}</div><p>${say}</p><details class="why2" data-why="${i}" ${UI.why.includes(i) ? 'open' : ''}><summary>Why?</summary><div class="wy"><div><h4>${SIDE.a}</h4>${because(i, A)}</div><div><h4>${SIDE.b}</h4>${because(i, B)}</div></div></details></section>`).join('')}</div>
<details class="fold weekfold"><summary>See both weeks</summary><p>The coloured ones are your electives. The rest are your compulsory courses.</p><div class="weeks">${[A, B].map((m, n) => { const w = E.solve([...M.base, ...m.courses]); return `<div class="wk"><h4>${Object.values(SIDE)[n]}<small>${m.courses.map(c => h(c.title)).join(', ')}</small></h4>${w.ok ? week(w.picks) : '<p>These don’t fit in one week.</p>'}</div>`; }).join('')}</div></details>`;
}
/** Redraws the comparison without moving the page. */
const sides = () => ['a', 'b'].map(k => { const cs = column(k), u = sumU(cs.filter(Boolean)), left = room() - u; return `<div class="cset"><h2>${SIDE[k]}<small>${left < 0 ? `${cr(-left)} over the limit` : u ? `${cr(u)} used, ${left} left` : `${cr(left)} left`}</small></h2>${cs.map((c, i) => `<div id="c-${k}${i}">${cell(k, i)}</div>`).join('')}</div>`; }).join('');
function board() { put('#sides', sides()); put('#result', result()); put('#clear', clearBtn()); }
const clearBtn = () => (filled('a').length + filled('b').length ? '<button data-a="clearAll">Clear both</button>' : '');
function comparePage() {
  if (!S.done || !M.b) return '<section class="page"><h1>Compare courses</h1><p class="verdict">Tell us your branch and semester first, so we know your compulsory courses and how many electives you have room for.</p><div class="row mid"><a class="btn pri" href="#find-1">Answer a few questions</a></div></section>';
  const n = moreRows([]), u = room(), used = sumU(M.base) + E.LIMIT - M.cap, ONE = ['', 'one elective', 'two electives', 'three electives', 'four electives', 'five electives', 'six electives', 'seven electives', 'eight electives'];
  return `<section class="page wide"><div class="intro"><h1>Stuck between two?</h1><p>${!used ? `You have no CDCs left in ${S.sem}, so all ${E.LIMIT} credits are free. We show room for up to six electives.` : u >= 2 ? `Your CDCs${M.added.length ? ' and added courses' : ''} take ${used} of ${E.LIMIT} credits in ${S.sem}. You have ${u} left, enough for ${n > 1 ? 'up to ' : ''}${ONE[n] || n + ' electives'}.` : `Your CDCs already take ${used} of ${E.LIMIT} credits in ${S.sem}, so an elective may not fit.`}</p></div>
<div class="versus"><div class="ctop" id="sides">${sides()}</div><div id="clear" class="row mid">${clearBtn()}</div><div id="result" class="versus" aria-live="polite">${result()}</div></div></section>`;
}
/* ---------- the Review tab: one course at a time, judged against the student's own answers ---------- */
function reviewPage() {
  if (!S.done || !M.b) return '<section class="page"><h1>Review a course</h1><p class="verdict">Tell us about yourself first. The review compares a course with your answers.</p><div class="row mid"><a class="btn pri" href="#find-1">Answer a few questions</a></div></section>';
  return `<section class="page"><div class="intro"><h1>Should you take it?</h1><p>Heard about a course from a senior? Type it here and see if it suits you.</p></div><div id="c-r0" class="ctop rin">${cell('r', 0)}</div><div id="revs" class="revs" aria-live="polite">${reviews()}</div></section>`;
}
const reviews = () => S.rev.map(byNo).filter(c => c && M.type(c)).map(review).join('') || `<div class="stackv starters"><p>Or start with one we would suggest.</p>${['HUEL', 'DEL', 'OPEL'].flatMap(t => M.by[t].slice(0, 1)).map(c => `<button class="hit ${M.type(c)}" data-a="review" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${M.type(c)} ${h(c.no)}, ${cr(c.U)}</small></button>`).join('')}</div>`;
function review(c) {
  const t = M.type(c), s = M.scored.get(c.no), fit = E.fits(M.base, c), pre = M.pre(c), k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length;
  const hrs = Object.values(k).reduce((a, b) => a + b, 0), stop = !fit.ok ? named(fit.reason) : pre.state === 'missing' ? `Needs ${pre.needs.filter(n => !n.ok).map(needText).join(' and ')} first` : '', word = s.score >= 75 ? 'Yes, this one suits you' : s.score >= 60 ? 'A decent pick for you' : s.score >= 45 ? 'Could work, nothing special' : 'Probably not for you';
  const days = fit.ok ? E.sameDay(c, M.base).map(d => `${d.kind === 'midsem' ? 'Midsem' : 'Compre'} is on the same day as ${d.with.map(w => w.title).join(' and ')}`) : [], less = [...s.watch, ...days, ...(c.past ? [] : ['No past grades on record, so we can’t say how it is graded'])];
  const better = M.by[t].filter(x => x !== c && M.scored.get(x.no).score > s.score).slice(0, 3), intro = about?.courses[c.no]?.[0];
  return `<article class="rev ${t}"><div class="ctl"><p><span class="ty ${t}">${t}</span> ${h(c.no)}, ${cr(c.U)}</p><button class="cx" data-a="unreview" data-v="${h(c.no)}" aria-label="Remove the review of ${h(c.title)}">×</button></div><h2>${h(c.title)}</h2>${intro ? `<p>${h(intro)}</p>` : ''}
<div class="rv ${t}"><b>${s.score}<small>/100</small></b><p>${stop ? `${s.score >= 60 ? 'It suits you, but you' : 'You'} can’t take it in ${S.sem}` : word}</p></div>${stop ? `<p class="note no">${h(stop)}.</p>` : ''}
<p class="facts">${c.past?.g ? `The average student got ${/^A/.test(c.past.g) ? 'an' : 'a'} <b>${h(c.past.g)}</b>.` : 'No past grades on record.'} ${hrs ? `<b>${hrs} hour${hrs === 1 ? '' : 's'}</b> of class a week.` : ''} ${fit.ok ? (days.length ? `<b>${days.length}</b> exam day${days.length === 1 ? '' : 's'} shared with your CDCs.` : 'No exam on the same day as your CDCs.') : '<b>Clashes</b> with your CDCs.'}</p>
<section><h3>Why it could work</h3>${s.why.length ? `<ul class="why">${s.why.map(w => `<li>${h(w.t)}</li>`).join('')}</ul>` : '<p>Nothing in your answers points to this course.</p>'}</section>
${less.length ? `<section><h3>Before you take it</h3><ul class="why">${less.map(w => `<li class="w">${h(w)}</li>`).join('')}</ul></section>` : ''}
${better.length ? `<section><h3>${t}s that suit you more</h3><div class="stackv">${better.map(x => `<button class="hit ${t}" data-a="review" data-v="${h(x.no)}"><b>${h(x.title)}</b><small>${h(x.no)}, ${cr(x.U)}, suits you ${M.scored.get(x.no).score}/100</small></button>`).join('')}</div></section>` : `<p>${stop ? '' : `No other ${t} that fits your timetable suits you more.`}</p>`}
<details class="fold"><summary>How we worked out ${s.score}/100</summary>${because(0, { courses: [c] })}</details>
${addTo(c)}<div class="row"><button data-a="open" data-v="${h(c.no)}">Full course details</button></div><small>Worked out from your answers and the course data. No student wrote this.</small></article>`;
}
/** Adds the open course to a column from its page, or takes it out again. */
const addTo = c => (S.done && M.b && M.type(c) ? `<div class="row addto"><span>Compare</span>${['a', 'b'].map(k => { const on = column(k).includes(c); return `<button data-a="toSide" data-k="${k}" data-v="${h(c.no)}" aria-pressed="${on}">${on ? `In ${SIDE[k]}` : `Add to ${SIDE[k]}`}</button>`; }).join('')}</div>` : '');
/** Every elective requirement in credits, from the Bulletin, with what the student says is done. */
function degree() {
  if (!M.plan) return '';
  const p = M.plan, n = p.need, l = M.b.least, row = ([t, k, of]) => { const got = Math.min(p.got[k], n[k]); return n[k] ? `<div class="deg ${t}"><span>${t}s${of ? `<small>${h(of)}</small>` : ''}</span><i class="bar2" style="--p:${got / n[k] * 100}%" aria-hidden="true"></i><b>${p.known ? `${got} of ${n[k]}` : n[k]}</b><small>at least ${l[k]} courses</small></div>` : ''; };
  const say = !p.known ? '<a href="#find-2">Add the elective credits you’ve done</a> and we’ll show what’s left.' : !p.credits ? 'You have done all the electives your degree needs. Anything more is extra.' : p.sems > 1 ? `That is about ${Math.ceil(p.credits / p.sems)} credits a semester over ${p.sems} semesters, counting this one.` : 'This is your last semester of classes for them.';
  return `<section class="degree"><h2>${p.known ? `${p.credits} elective credits left` : 'Elective credits you need'}</h2><div class="degs">${REQ().map(row).join('')}</div><p>${say}${p.dual ? ' You need the DELs of both degrees, and no OPELs: each degree’s DELs count as the other’s open electives.' : ''}</p><p>${p.cdc ? `Besides these, your compulsory courses from ${S.sem} on are ${p.cdc} credits, if you passed all the earlier ones. ` : ''}${p.dual ? 'Practice School II is 20 credits and the thesis in 5-1 is 9.' : p.ps ? `Practice School II is ${p.ps} credits, and a thesis is 16.` : 'We count your Practice School or thesis in 4-1 as done.'}</p><small>The credits come from the <a href="${h(db.minors.url)}" target="_blank" rel="noopener">${h(db.minors.title)}</a>.</small></section>`;
}
const put = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };

/** Everything that used to crowd the other pages. Each answer opens on its own. */
function info() {
  return `<section class="page"><h1>How it works</h1><div class="stackv"><details class="fold" id="dates"><summary>When do I register, and what are the rules?</summary><div class="stackv"><ul class="why">${[['register', 'Registration'], ['classes', 'Classes start'], ['swap', 'Last day to swap a course'], ['withdraw', 'Last day to withdraw from a course (may move)'], ['midsems', 'Midsems'], ['compres', 'Compres']].map(([k, t]) => `<li>${t}: <b>${[all.dates[k]].flat().map(d => day(d, k !== 'midsems' && k !== 'compres')).join(' to ')}</b></li>`).join('')}</ul><p>These are for the second semester of 2026-27, from the <a href="${h(all.dates.url)}" target="_blank" rel="noopener">academic calendar</a>.${all.courses.some(c => /^07\/03/.test(c.midsem)) ? ' The tentative timetable also puts some midsems on Sunday, 7 March.' : ''}</p><p>You can take up to ${E.LIMIT} credits a semester, and at most 4 electives more than your degree needs. Two compres can’t be at the same time. Keep hour 4, 5 or 6 free every day for lunch.</p><p>Adding or swapping an elective later is first come, first served. Your PR number doesn’t matter then. A course can be cancelled if too few people register, so keep a second choice ready.</p><p>A higher-degree (G) course needs a CGPA of 7 or more, one a semester and two in all.</p></div></details><details class="fold"><summary>Which other sites should I use?</summary><div class="stackv"><ul class="why">${[['augsd', 'AUGSD', 'timetables, prerequisites and notices'], ['handouts', 'Course handouts', 'what is taught and how it’s marked'], ['nalanda', 'Nalanda', 'slides and announcements once you’re enrolled'], ['studydeck', 'StudyDeck', 'notes shared by students'], ['papers', 'Library past papers', 'old midsems and compres']].map(([k, t, d]) => `<li><a href="${h(all.links[k])}" target="_blank" rel="noopener">${t}</a>: ${d}</li>`).join('')}</ul><p>Most of them ask for your BITS sign-in.</p></div></details><details class="fold"><summary>What are DELs, HUELs and OPELs?</summary><div class="stackv"><p>A <b>DEL</b> is an elective from your own department. A <b>HUEL</b> is a humanities elective. An <b>OPEL</b> is an open elective, from almost any department.</p><p>A degree needs 8 credits of HUELs, 12 to 18 of DELs, depending on the degree, and 15 of OPELs. That is at least 3 HUELs, 4 to 6 DELs and 5 OPELs. In a dual degree you need the DELs of both, and no OPELs, because the DELs of one count as the open electives of the other. The compulsory courses are called <b>CDCs</b>.</p><p>Your own department’s electives count as DELs, plus the courses from other departments in the <a href="${h(db.dels.url)}" target="_blank" rel="noopener">official course lists</a>. Newer courses may not be in those lists yet, so confirm in the ERP.</p></div></details><details class="fold"><summary>How are my suggestions chosen?</summary><div class="stackv"><p>We take out every course that clashes with your CDCs or needs something you haven’t done. Then we rank the rest by what you said matters most, your career, your further studies and past grading.</p><p>Two exams on one day are allowed, and we tell you when that happens. Two at the same time aren’t.</p><p>How a course links to a career or a field of study comes from its title, and its workload from class hours. How it’s marked comes from last semester’s handout for ${db.courses.filter(c => c.how).length} courses. For the others we judge it from the title.</p><p>We assume you passed every CDC before the semester you pick, and leave out any elective that needs more. If you did the missing course as an elective, open the elective’s page and tap “I’ve done” to say so. ${db.courses.filter(c => !c.prereq).length} loaded courses have no entry in the official list. Their pages say so.</p></div></details><details class="fold"><summary>How do projects (SOPs) work?</summary><div class="stackv"><p>A project is 3 credits of work with a professor instead of a class. There is no midsem or compre. In your own department it counts as a DEL. In Humanities (HSS F266) it counts as a HUEL, and anywhere else as an OPEL.</p><p>You can take one a semester in 2-2 and in third year, and two in fourth year. At most 3 count as DELs, 3 as OPELs and 5 in all. You can’t repeat the same one.</p><p>You have to apply before the semester starts. For the second semester of 2026-27 the last date was ${day(all.dates.projects, false)}, by the <a href="${h(all.dates.projectsUrl)}" target="_blank" rel="noopener">official notice</a>.</p><p>Rules come from the <a href="${h(db.projects.rules)}" target="_blank" rel="noopener">ARCD questions page</a>, areas and hours from the <a href="${h(db.projects.guide)}" target="_blank" rel="noopener">Students’ Academic Cell guide</a> of 2023, and Mechanical professors from the <a href="${h(db.projects.faculty)}" target="_blank" rel="noopener">department</a>. Other departments’ professors aren’t loaded yet.</p></div></details><details class="fold"><summary>How does Compare work?</summary><div class="stackv"><p>You fill both columns yourself. Tap a box to see your best suggestions first, or search all the DELs, HUELs, OPELs and projects of your semester. You can search by name, by ID, by credits (“2 credits”, “2 credit OPEL”) or by topic. Topics are looked up only when no course has that name. Each column has as many boxes as your credits left can hold. With 8 credits left, that is one 2-credit course and two 3-credit ones. Boxes come and go as you use up credits.</p><p>If a course clashes, we name the course it clashes with. If it needs a course you haven’t done or goes over the credit limit, we say so. You can still compare it.</p><p>The table shows how well each option suits you, hours a week, exams on the same day, past grades and how light later semesters get. Finishing more electives now means more work this semester and fewer credits in each later one. The overall match weighs these by what you said matters most. That weighting is ours. Tap “Why?” to see the working.</p></div></details><details class="fold"><summary>What is in a review?</summary><div class="stackv"><p>Enter any HUEL, OPEL or DEL of your semester. We compare it with your answers: career paths, further studies, what you want to learn or avoid, your strengths, your comment and what matters most to you.</p><p>The review is ours, worked out from your answers and the course data. We don’t have reviews written by students.</p><p>From a comment we can use subjects, kinds of work, a lighter workload and class times such as 8 am or Saturday. We take hour 1 as 8 am.</p></div></details><details class="fold"><summary>How are my credits left worked out?</summary><div class="stackv"><p>We take the elective credits your degree needs from the Academic Bulletin and subtract the ones you tell us you’ve done. We don’t guess what you’ve done. An extra HUEL or DEL counts as an open elective. Your ERP performance sheet has the final word.</p><p>In a dual degree, the DELs of your M.Sc. and your B.E. are counted separately. We also take Practice School II plus a 9-credit thesis, one of the ways to finish both degrees in five years.</p></div></details><details class="fold"><summary>Where does the data come from?</summary><div class="stackv"><p>Course names, credits, faculty, slots and exam dates come from the <a href="${h(db.source.url)}" target="_blank" rel="noopener">${h(db.source.title)}</a>. CDC lists come from <a href="${h(db.structure.url)}" target="_blank" rel="noopener">${h(db.structure.title)}</a>. Prerequisites come from the <a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">${h(db.prereqs.title)}</a> and the one of 18 January 2025, which fills the gaps. ${db.courses.length} courses are loaded for ${S.sem}.</p><p>You can plan 2-2, 3-2 and 4-2 here. We’ll add 2-1, 3-1 and 4-1 when their new timetable is out. Until then, “also ran in the first semester” means the <a href="${h(db.other.url)}" target="_blank" rel="noopener">timetable of first semester 2026-27</a>, and departments can change what they offer.</p><p>The average grade and how far an A sat above it are for the latest semester on record. ${db.courses.filter(c => c.past).length} of our courses have this. It shows the past, not a promise.</p><p>What a course covers and what a minor needs come from the <a href="${h(db.minors.url)}" target="_blank" rel="noopener">${h(db.minors.title)}</a>, in our words.</p><p>The timetable is the tentative one of 23 December 2026, so hours, rooms and dates can still change. Many rooms aren’t printed in it yet. Courses that ran last year but aren’t in it aren’t suggested.</p><p><b>Not here yet:</b> class hours of first-year courses, M.Sc. General Studies, and Pharmaceutical Engineering, whose first batch is still in first year. Third-year hours for Environmental and Sustainability and for Semiconductor and Nanoscience aren’t in any timetable yet.</p></div></details>${CLIENT_ID ? `<details class="fold"><summary>What happens when I sign in?</summary><div class="stackv"><p>Google tells this page your name and BITS email, so we know you’re from BITS. They’re kept in this browser with your answers for 30 days, and we don’t send them anywhere. Sign out at the bottom of any page.</p></div></details>` : ''}<details class="fold"><summary>Load a new timetable</summary><div class="stackv"><p>One section per line: <code>GS F233|Public Policy|3 - 3|L1|Faculty|6155|M W F 8|11/03 FN2|07/05 FN</code>. JSON from a timetable generator may also work. It changes the slots on this device only.</p><textarea id="imp" rows="5" aria-label="Timetable rows"></textarea><div class="row"><button data-a="import">Load</button>${S.imported ? '<button data-a="unimport">Go back to the built-in timetable</button>' : ''}</div><div id="impmsg"></div></div></details></div></section>`;
}
/* ---------- minors ---------- */
const inMinor = (g, c) => g.some(x => x.includes(c.no) || (c.same && x.includes(c.same)));
/** The minors one course counts towards, on its own page. */
function minorBlock(c) {
  const l = db.minors.list.filter(m => inMinor([...m.core, ...m.more], c)); if (!l.length) return '';
  return fold('Counts towards a minor', `<p>${l.map(m => `${h(m.name)}${inMinor(m.core, c) ? ' (core)' : ''}`).join(', ')}. <a href="#minors">See what a minor needs</a></p>`);
}
function minorsPage() {
  const l = E.minorsFor(db, M.code, S.done ? M.scored : null), name = n => all.names[n] || db.minors.titles[n] || db.courses.find(c => c.no === n)?.title || db.other.only.find(x => x[0] === n)?.[1] || n;
  const say = { cdc: 'one of your CDCs', now: `runs in ${S.sem}`, later: 'ran in the first semester this year', no: 'not in either timetable this year' };
  const line = x => (x.at === 'now' ? `<button class="hit ${M.type(byNo(x.no)) || 'CORE'}" data-a="open" data-v="${h(x.no)}"><b>${h(name(x.no))}</b><small>${h(x.no)}, ${say.now}</small></button>` : `<div class="hit flat ${x.at === 'no' ? 'off' : 'CORE'}"><b>${h(name(x.no))}</b><small>${h(x.no)}, ${say[x.at]}</small></div>`);
  const one = m => { const on = m.more.filter(x => x.at !== 'no'), off = m.more.filter(x => x.at === 'no'); return `<details class="fold minor"><summary><b>${h(m.name)}</b><small>${m.own ? 'Mostly your own degree, so it isn’t for you' : m.missing ? `${m.missing} of its ${m.core.length} core course${m.core.length > 1 ? 's' : ''} ${m.missing > 1 ? 'aren’t' : 'isn’t'} running this year` : m.can ? `All its core courses run this year${m.mine ? `, and ${m.mine} of your CDCs count${m.mine > 1 ? '' : 's'}` : ''}` : 'Too few of its courses are running this year'}</small></summary><div class="stackv"><p>At least ${m.n} courses and ${m.u} credits.${m.note ? ' ' + h(m.note) : ''}</p><h3>Core, all needed</h3>${m.core.map(line).join('')}<h3>Electives, pick from these</h3>${on.map(line).join('')}${off.length ? `<small>Not running this year: ${off.map(x => h(name(x.no))).join(', ')}.</small>` : ''}</div></details>`; };
  const can = l.filter(m => m.can), rest = l.filter(m => !m.can);
  return `<section class="page"><div class="intro"><h1>Thinking of a minor?</h1><p>A minor is a separate certificate for 5 or 6 courses in one area outside your degree. Your electives can count towards it, so it needn’t mean extra courses.</p></div>
<ul class="why"><li>You declare it at the end of second year, and there is a small fee.${+S.sem[0] > 2 ? ' If you haven’t yet, ask whether you still can.' : ''}</li><li>You need an average of 4.5 or more in its courses.</li><li>At most 2 of your CDCs can count, and one project. No course counts for two minors.</li></ul>
${M.b ? '' : '<p class="note">Tell us your branch and we’ll show which of your CDCs count. <a href="#find-1">Enter your branch</a></p>'}
<h2>Possible with this year’s courses</h2>${S.done ? '<p>The ones closest to your answers come first.</p>' : ''}<div class="stackv">${can.map(one).join('')}</div>
<details class="fold"><summary>${rest.length} more that are hard to finish right now</summary><div class="stackv">${rest.map(one).join('')}</div></details>
<small>A course that isn’t running now may come back next year, so ask the department before you decide.</small></section>`;
}
/* ---------- pages ---------- */
/** The marked-up timetable on the start page. It is written once, in index.html. */
const PAPER = document.querySelector('.stage')?.outerHTML || '', HERO = document.querySelector('.hero')?.outerHTML || '';
/** The two buttons on the start page. They change once a student has answered the questions. */
/** The way in: nothing but Google's button until a BITS account has signed in. */
const gate = () => '<div class="doors gate"><p>Sign in with your BITS email to start.</p><div id="gbtn"></div><p id="gmsg" role="alert"></p><small>Only BITS accounts work here, from any campus. Your answers stay in this browser.</small></div>';
const knock = () => { if (locked()) button($('#gbtn'), enter, t => put('#gmsg', h(t))); };
function enter(who) {
  if (S.by && S.by !== who.email) S = { ...FRESH }; // someone else on the same computer starts afresh
  S.by = who.email; save(); if (!db) return; model(); between(() => { render(); scrollTo(0, 0); });
}
const doors = () => { if (locked()) return gate(); const on = S.done && M.b; return `<div class="doors"><a class="door main" href="${on ? '#find' : '#find-1'}"><b>${on ? 'See my electives' : 'Find my electives'}</b><span>${on ? h(`${M.code} in ${S.sem}`) : 'Takes a minute'}</span></a><a class="door" href="#courses"><b>Look up a course</b><span>Grades, slots, exams</span></a></div>${on ? '<a class="quiet" href="#compare">Compare two options</a>' : ''}`; };
const V = {
  home: () => { const w = myWeek(); return `<section class="start${w ? ' mine' : ''}"><canvas class="sky" aria-hidden="true"></canvas><div class="say">${w ? `<h1 class="hero" aria-label="Which electives should I take in ${S.sem}?"><span class="ln" aria-hidden="true"><span>Which electives</span></span><span class="ln" aria-hidden="true"><span>should I take</span></span><span class="goal" aria-hidden="true">${line('in ' + S.sem)}</span></h1>` : HERO}${doors()}</div>${w ? `<div class="stage"><p class="jot">${h(w.jot)}<svg viewBox="0 0 70 46" aria-hidden="true"><path d="M4 5c10 24 30 33 58 31M50 27l13 9-12 8"/></svg></p><svg class="steam" viewBox="-30 -70 60 70" aria-hidden="true"><path d="M-9 -6c-9-12 8-18 0-30s6-16 1-26"/><path d="M8 -4c8-11-7-18 1-29s-5-14 0-22"/></svg><span class="tip" aria-hidden="true"></span><div class="pens">${w.notes(w.shows[0])}</div></div>` : PAPER}</section>`; },
  find() {
    const at = +location.hash.split('-')[1] || (S.done && M.b ? 0 : 1);
    return at ? form(Math.min(at, LAST)) : results();
  },
  compare: comparePage,
  review: reviewPage,
  minors: minorsPage,
  courses: () => S.done && M.b ? results() : `<section class="page"><h1>Look up a course</h1><input id="q" class="bigq" type="search" data-q value="${h(UI.q)}" placeholder="Course, topic or “2 credits”" aria-label="Search by course, topic or credits" autocomplete="off"><div id="list" class="stackv">${found()}</div></section>`,
  info
};
/* ---------- the questions, one small step at a time ---------- */
const STEPS = ['You', 'Progress', 'Priorities', 'Future', 'Project'], LAST = 5;
const BODY = {
  1: () => `<div id="sem">${semBlock()}</div>${branchBlock()}<div id="cdc" class="stackv">${cdcBox()}</div>`,
  2: () => `<label>Your CGPA<input id="f-cgpa" data-f="cgpa" value="${h(S.cgpa)}" inputmode="decimal" placeholder="Out of 10" autocomplete="off"></label><div id="credits">${creditBox()}</div>`,
  3: () => `<div class="stackv" role="group" aria-labelledby="gl"><span class="lab" id="gl">What matters most?</span><div class="chips" id="goals">${goalChips()}</div></div><div class="stackv"><span class="lab">Fill these in if you want to</span><div class="blanks">${blank('want', 'I want to learn', 'coding, finance')}${blank('avoid', 'I want to avoid', 'essays, exams')}${blank('strong', 'I am good at', 'maths, writing')}</div><div id="want" aria-live="polite">${wantNote()}</div></div><div id="fit">${marks() ? fitBlock() : ''}</div>`,
  4: () => `${marks() ? '' : `<div id="fit">${fitBlock()}</div>`}<div id="study" class="ask">${studyBlock()}</div>`,
  5: () => `<div id="project">${projectBlock()}</div>`
};
/** The last question: anything the others did not ask. We show at once what we could use from it. */
const noteBlock = () => `<div class="stackv general"><label for="f-note">Anything else about your semester?</label><small>This is for all your electives, not the project. You can leave it empty.</small><textarea id="f-note" data-f="note" rows="3" maxlength="400" placeholder="No 8 am classes. I have club practice, so nothing too heavy. I would love some coding.">${h(S.note)}</textarea><div id="note" aria-live="polite">${noteNote()}</div></div>`;
function noteNote() {
  if (S.note.trim().length < 3) return '<small>Use your own words: subjects, class times or how busy you are.</small>';
  const n = noted(), yes = E.wantNames(n.like).filter(x => !E.wantNames(n.avoid).includes(x)), no = [...E.wantNames(n.avoid), ...E.timeNames(n.times)], out = [yes.length && `Looking for: ${yes.join(', ')}.`, no.length && `Avoiding: ${no.join(', ')}.`, n.goal === 'light' && 'Keeping the workload lighter.'].filter(Boolean);
  return `<small>${out.length ? h(out.join(' ')) + ' Your suggestions use this.' : 'Saved with your answers. We couldn’t turn it into a preference, so it doesn’t change your suggestions. Naming a subject, a class time or your workload helps.'}</small>`;
}
/** What is missing in one step, in plain words, or ''. */
const missing = n => ({
  1: () => (halfDual() ? 'Type both of your degree codes together, such as B1A4.' : !M.b ? 'Type your branch code, such as A1 or A7.' : ''),
  2: () => (!(+S.cgpa > 0 && +S.cgpa <= 10) ? 'Enter your CGPA, up to 10.' : Object.values(S.cred || {}).some(x => !/^\s*\d{0,2}\s*$/.test(x)) ? 'Enter your elective credits as whole numbers, such as 6.' : ''),
  3: () => (marks() && !S.good.length ? 'Pick at least one thing you score well in.' : ''),
  4: () => (!marks() && !E.careerTopics(paths()).main.length ? 'Pick at least one career path, or name a field such as finance or robotics.' : !marks() && S.career.trim() && !E.careerTopics(S.career).main.length ? `We couldn’t match “${h(S.career.trim())}”. Try a field such as finance or robotics, or clear it.` : S.plan && (S.plan !== 'maybe' || S.field.trim()) && !E.studyTopics(S.plan, S.field).main.length ? 'Pick the field you want to study further, or type a subject such as robotics.' : ''),
  5: () => (canProject() && S.proj !== 'no' && howTopic() === 'own' && !S.topic.trim() ? `Type your project topic, or choose “${projectsShut() ? 'No' : 'Find one for me'}”.` : canProject() && hasTopic() && !S.topicDept ? 'Choose the department of your project.' : '')
}[n]());
const firstGap = () => [1, 2, 3, 4, 5].find(missing);
function form(n) {
  const gap = firstGap() || 9;
  return `<section class="page"><form id="home" class="ask" data-step="${n}"><nav class="steps5" aria-label="Steps">${STEPS.map((t, i) => (i + 1 <= gap || i < n ? `<a href="#find-${i + 1}" class="${i + 1 < n ? 'past' : ''}" ${i + 1 === n ? 'aria-current="step"' : ''}>${t}</a>` : `<span>${t}</span>`)).join('')}</nav>
${BODY[n]()}${n === LAST ? noteBlock() : ''}<div id="msg" role="alert"></div><div class="bar">${n > 1 ? `<a class="back" href="#find-${n - 1}">Back</a>` : ''}<button class="pri big">${n === LAST ? 'Show my suggestions' : 'Next'}</button></div></form></section>`;
}
/** Two compulsory courses with exams at the same time, which a tentative timetable can contain. */
function cdcClash() {
  const pairs = new Map(); for (const e of E.examClashes(M.base)) { const k = e.a + e.b; pairs.set(k, { ...e, kinds: [...(pairs.get(k)?.kinds || []), `${e.kind} (${E.when(e.when)})`] }); }
  return [...pairs.values()].map(e => `<p class="note no">${h(byNo(e.a).title)} and ${h(byNo(e.b).title)}, both compulsory in ${S.sem}, have the same ${h(e.kinds.join(' and '))}${all.tentative ? ' in the tentative timetable' : ''}. Ask your department which one will move.</p>`).join('');
}
/** The Suggested tab: the lists, a search box and the credits left. Nothing is chosen for the student. */
function results() {
  const jump = (n, t) => `<a href="#find-${n}" title="Change this">${h(t)}</a>`, you = [jump(1, `${M.code} in ${S.sem}`), jump(2, `CGPA ${S.cgpa}`), jump(3, GOALS.find(g => g[0] === S.goal)[1]), ...(marks() ? [] : [jump(4, (l => (l.length > 2 ? `${l.length} career paths` : l.join(', ')))([...S.careers, S.career.trim()].filter(Boolean)))]), ...(S.plan ? [jump(4, S.plan === 'maybe' ? `Maybe ${S.field.trim() ? E.studyAs(S.plan, S.field) : 'further studies'}` : E.studyAs(S.plan, S.field).replace(/^an? /, '').replace(/^./, x => x.toUpperCase()))] : []), jump(5, canProject() ? { yes: 'With a project', no: 'No project', maybe: 'Project or not' }[S.proj] : 'No project'), ...(S.note.trim() ? [jump(LAST, 'Your comment')] : [])].join('');
  return `<section class="page wide"><div class="intro"><h1>Your electives for ${S.sem}</h1><div class="you" role="group" aria-label="Your answers. Tap one to change it">${you}</div><p>None of these clash with your CDCs, but some need a certain section of one. Open a course to see which. The ones with better past grades come first, but that doesn’t make them easy.</p>${M.plan && !M.plan.chart && M.dual ? `<p class="note">The official chart has no electives in ${S.sem}. Your CDCs take ${E.LIMIT - room()} of ${E.LIMIT} credits, so ${room() < 2 ? 'nothing more fits' : `you have room for ${room()} more at most`}.</p>` : ''}</div>${cdcClash()}
<input id="q" class="bigq narrow" type="search" data-q value="${h(UI.q)}" placeholder="Course, topic or “2 credits”" aria-label="Search by course, topic or credits" autocomplete="off"><div id="list" class="stackv">${found()}</div>
<div class="row mid"><a class="btn pri" href="#compare">Compare two options</a><a class="btn" href="#minors">Look at minors</a></div>${takenList()}<div id="clashes">${clashing()}</div><div id="helds">${held()}</div>${M.plan ? `<details class="fold"><summary>See my credits left</summary>${degree()}</details>` : ''}</section>`;
}
/** Courses the student marked as taken, each with a way back. */
function takenList() {
  const n = S.taken.length; if (!n) return '';
  const name = v => db.courses.find(c => c.no === v)?.title || all.courses.find(c => c.no === v)?.title || all.names[v] || v;
  return `<details class="fold" id="taken"><summary>${n} course${n > 1 ? 's' : ''} you marked as taken</summary><div class="stackv">${S.taken.map(v => `<div class="tk"><span><b>${h(name(v))}</b><small>${h(v)}</small></span><button data-a="back" data-v="${h(v)}" aria-label="Bring back ${h(name(v))}">Bring back</button></div>`).join('')}${n > 1 ? '<div class="row"><button data-a="untake">Bring all back</button></div>' : ''}</div></details>`;
}
/** "Midsem clashes with Heat Transfer (9 Mar, morning)", for an elective that cannot sit with the student's compulsory courses. */
const clashLine = c => { if (!M.b || !M.type(c)) return ''; const f = E.fits(M.base, c); return f.ok ? '' : `<small class="warn">${h(named(f.reason))}</small>`; };
/** The electives left out only because they clash, best match first, each with the course in the way. */
function clashing() {
  const l = db.courses.filter(c => M.type(c) && !S.taken.includes(c.no) && M.pre(c).state !== 'missing' && !E.fits(M.base, c).ok).sort((a, b) => M.scored.get(b.no).score - M.scored.get(a.no).score); if (!l.length) return '';
  return `<details class="fold" id="clash" ${UI.clash ? 'open' : ''}><summary>${l.length} electives clash with your CDCs. See which ones</summary><div class="stackv">${l.slice(0, UI.clash || 8).map(c => `<button class="hit ${M.type(c)}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${M.type(c)}, ${h(c.no)}, ${cr(c.U)}, suits you ${M.scored.get(c.no).score}/100</small>${clashLine(c)}</button>`).join('')}${l.length > 8 ? `<div class="row">${l.length > (UI.clash || 8) ? '<button data-a="moreClash">Show more</button>' : ''}${(UI.clash || 8) > 8 ? '<button data-a="lessClash">Show less</button>' : ''}</div>` : ''}</div></details>`;
}
/** The electives left out only because something has to be done first, best match first. */
function held() {
  const l = db.courses.filter(c => M.type(c) && !S.taken.includes(c.no) && M.pre(c).state === 'missing').sort((a, b) => M.scored.get(b.no).score - M.scored.get(a.no).score), n = UI.held || 8; if (!l.length) return '';
  return `<details class="fold" id="held" ${UI.held ? 'open' : ''}><summary>${l.length} electives need another course first. See which ones</summary><div class="stackv"><p>Finished the course one of these needs, as an elective? Open it and say so.</p>${l.slice(0, n).map(c => `<button class="hit ${M.type(c)}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${M.type(c)}, ${h(c.no)}, ${cr(c.U)}</small><small class="warn">Needs ${M.pre(c).needs.filter(x => !x.ok).map(x => h(needText(x))).join(' and ')}</small></button>`).join('')}${l.length > 8 ? `<div class="row">${l.length > n ? '<button data-a="moreHeld">Show more</button>' : ''}${n > 8 ? '<button data-a="lessHeld">Show less</button>' : ''}</div>` : ''}</div></details>`;
}
function found() {
  const q = UI.q.trim().toLowerCase().replace(/^([a-z]{2,5})\s*(f\d*)$/, '$1 $2'); if (q.length < 2) {
    if (!S.done || !M.b) return '<p class="note">Answer a few questions and your suggested HUELs, DELs and OPELs show up here.</p><div class="row mid"><a class="btn" href="#find-1">Find my electives</a></div>';
    const g = c => GRADES[c.past?.g] ?? -1, by = (x, y) => g(y) - g(x) || (x.past?.up ?? 999) - (y.past?.up ?? 999) || M.scored.get(y.no).score - M.scored.get(x.no).score;
    const group = (t, l, more, k = t, of = '', left = '', shut = '') => `<section class="sgroup ${t}${t === 'OPEL' && M.dual ? ' all' : ''}" data-k="${k}"><h2 class="ty ${t}">${t === 'PROJ' ? 'Projects (SOP)' : t + 's'}${of ? ` <small>${h(of)}</small>` : ''}</h2>${left ? `<p class="lf">${left}</p>` : ''}${shut ? `<details class="fold"><summary>${shut}</summary>${l || `<p>No ${t} fits this semester.</p>`}${more}</details>` : `${l || `<p>No ${t} fits this semester.</p>`}${more}`}</section>`;
    const p = M.plan, lists = Object.fromEntries(REQ().map(([t, k]) => [k, M.by[t].filter(c => req(c, t) === k)]));
    return `${p.known ? '' : `<p class="ask-cr">How many elective credits have you done? <a href="#find-2">Add them</a> and we’ll show how many you have left of each.</p>`}<div class="sugs">${REQ().map(([t, k, of]) => {
      const all = lists[k], l = all.slice(0, Math.max(10, UI.sug[k] || 0)).sort(by), n = UI.sug[k] || 5, e = p.electives[k], need = p.need[k], over = p.known && need && !e;
      const left = !need ? 'Your dual degree needs no OPELs. These would be extra.' : !p.known ? `Your degree needs ${need} credits` : e ? `<b>${e} of ${need} credits left</b>, about ${Math.ceil(e / 3)} course${e > 3 ? 's' : ''}` : `You’ve done all ${need} credits. ${k !== 'o' && p.electives.o ? 'One more would count as an open elective.' : 'More would be extra.'}`;
      return group(t, l.slice(0, n).map(c => `<button class="hit sug ${t}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}, ${cr(c.U)}, suits you ${M.scored.get(c.no).score}/100${reqs(c, t).length > 1 ? '. Counts for either degree' : ''}</small><em${c.past?.g ? '' : ' class="none"'}>${h(c.past?.g || '–')}<small>${c.past?.g ? 'average' : 'no record'}</small></em></button>`).join(''), l.length > n || all.length > l.length || n > 5 ? `<div class="row">${l.length > n || all.length > l.length ? `<button data-a="moreSug" data-v="${k}">Show more ${t}s</button>` : ''}${n > 5 ? `<button data-a="lessSug" data-v="${k}">Show less</button>` : ''}</div>` : '', k, of, left, over || !need ? `See ${t}s anyway` : '');
    }).join('')}</div>${canProject() && S.proj !== 'no' && M.best.length ? group('PROJ', `<p>3 credits with a professor, and no midsem or compre.</p><div class="sugs">${M.best.map(({ c }) => `<button class="hit PROJ" data-a="open" data-v="${h(c.no)}" aria-pressed="false"><b>${h(c.title)}</b><small>${h(id(c))}, ${cr(c.U)}, counts as a${c.type === 'OPEL' ? 'n' : ''} ${h(typeOf(c, c.type))}</small></button>`).join('')}</div>`, '') : projectsShut() ? `<p class="shut">Applications for a project (SOP) in ${S.sem} have closed. <a href="#find-5">${ideas() ? `Applied already, or looking for ${nextSem(1)}?` : 'Applied already?'}</a></p>` : ''}${today() > all.dates.swap ? '' : `<p class="shut">${today() > all.dates.register ? '' : `Registration is on <b>${day(all.dates.register)}</b>. `}You can swap electives until <b>${day(all.dates.swap)}</b>. <a href="#info">See all the dates</a></p>`}<small>Grades are from the latest semester on record. Uses the <a href="#info">${h(db.semester.replace(' Semester', ' semester').toLowerCase())} timetable</a>.</small>`;
  }
  const f = search(db.courses.filter(c => !(c.same && !c.no.toLowerCase().startsWith(q))), q), a = f.hits, note = searchNote(f), off = (f.text ? absent().filter(x => E.nameLevel(x, f.text) > 1) : []).slice(0, UI.n).map(x => `<div class="hit CORE"><b>${h(x.title)}</b><small>${h(x.no)}. Not running in ${S.sem}. ${x.at === db.last.semester ? 'Last ran' : 'Listed'} in the ${h(x.at.replace(' Semester', ' semester').toLowerCase())}</small></div>`).join(''); // courses of that name in another timetable: first when nothing by that name runs now, else last
  return (f.by === 'name' ? '' : off) + (note ? `<p>${h(note)}</p>` : '') + (a.slice(0, UI.n).map(({ c, why }) => `<button class="hit ${M.type(c) || 'CORE'}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}${M.type(c) ? ', ' + M.type(c) : ''}${c.U ? ', ' + cr(c.U) : ''}</small>${why ? `<small class="wy1">${h(why)}</small>` : ''}${clashLine(c)}</button>`).join('') + (a.length > UI.n || UI.n > 5 && a.length > 5 ? `<div class="row">${a.length > UI.n ? '<button data-a="moreHits">Show more</button>' : ''}${UI.n > 5 ? '<button data-a="lessHits">Show less</button>' : ''}</div>` : '') + (f.by === 'name' ? off : '') || (off ? '' : `<p class="note">${f.credits != null && !f.text ? `No ${f.type || 'course'} this semester has ${cr(f.credits)}.` : 'No course has that name, ID or topic. Try a shorter word.'}</p>`));
}
/** Everything needed to get a project: who to ask, what to write, and the rules. */
function mail(c, prof) {
  const goal = marks() || c.project.chosen ? '' : ` I want to work in ${(E.careerTopics(paths()).names.slice(0, 2).map(E.low).join(' or ')) || S.career.trim()}, and this area is close to that.`, study = ['ms', 'phd'].includes(S.plan) ? ` I also plan to apply for ${E.studyAs(S.plan, S.field)}.` : '';
  return `Subject: Request for a study project (${id(c)}) next semester\n\nDear Prof. ${prof || '[name]'},\n\nI am a ${{ 2: 'second', 3: 'third', 4: 'fourth' }[S.sem[0]]}-year ${M.b.name} student with a CGPA of ${S.cgpa}. I would like to do a study project with you next semester on ${c.title.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}.${goal}${study}\n\nI read [one paper or project of theirs] and was interested in [what caught your attention]. I can give it steady time every week.\n\nCould I meet you for ten minutes this week to discuss it?\n\nRegards,\n[Your name]\n[BITS ID]`;
}
/** The coloured top of a course page: what it is, in its type's colour. */
const head = (c, t, line, intro) => `<header class="shead ${t || 'CORE'}"><div><span>${line}</span><button class="x" data-a="close" aria-label="Close">×</button></div><h1>${h(c.title)}</h1>${intro}</header>`;
function openProject(c) {
  const d = db.projects.depts[c.dept], a = c.project, s = M.scored.get(c.no), L = (u, t) => `<a href="${h(u)}" target="_blank" rel="noopener">${t}</a>`;
  sheet.innerHTML = `<div class="sheet">${head(c, c.type, `${h(typeOf(c, c.type))}, ${h(id(c))}, 3 credits`, `<p>A study project with a ${h(d.name)} professor, in place of a class. No midsem or compre. You are judged on your work, reports and presentations.</p>`)}<div id="addto">${addTo(c)}</div>
${s.why.filter(w => w.f !== 'workload').length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.filter(w => w.f !== 'workload').map(w => `<li>${h(w.t)}</li>`).join('')}</ul></section>` : ''}
${S.applied && projectsShut() ? `<section><h2>What to do now</h2><ul class="why"><li>Check on the ERP that ${h(id(c))}${a.named ? ` with Prof. ${h(a.profs[0])}` : ''} is approved.</li><li>Register for it as a course too, or it will not count.</li></ul></section>
` : `<section><h2>Who to ask</h2>${a.named ? `<p>Prof. ${h(a.profs[0])}, as you entered. Ask whether they are taking students and whether the topic suits them.</p>` : a.profs.length ? `<p>These professors list work in ${a.chosen ? h(a.area.toLowerCase().includes('(') ? a.area : E.low(a.area)) + ', the closest area to your topic' : 'this area'}:</p><ul class="why">${a.profs.map(n => `<li>Prof. ${h(n)}</li>`).join('')}</ul><p>From the ${L(db.projects.faculty, 'department’s list')}. Newer professors may be missing.</p>` : `<p>${a.chosen ? `Look for a professor close to your topic in the ${L(d.url, h(c.dept === 'GS' ? db.projects.depts.HSS.name : d.name) + ' department')}.` : `The ${L(d.url, h(d.name) + ' department')} works in this area.`} Its faculty pages show who does what.</p>`}</section>
<section><h2>What to write</h2><pre class="mail" id="mail">${h(mail(c, a.profs[0]))}</pre><div><button class="pri" data-a="mail" data-v="${h(c.no)}">Copy email</button></div><p>Fill in the brackets. Professors reply more often to someone who has read their work.</p></section>
<section><h2>How to get it</h2><ul class="why"><li>Email two or three professors now. Places fill first come, first served in many departments.</li><li>Once one agrees, apply for ${h(id(c))} on the ERP.</li><li>Also register for it as a course, or it will not count.</li></ul></section>
`}<section><h2>${canProject() && projectsShut() ? 'Good to know' : 'Before you decide'}</h2><ul class="why">${a.chosen && !projectsShut() ? '<li>Agree the exact topic with your professor. They may narrow it or change it.</li>' : ''}${d.hours ? `<li>Expect ${h(d.hours)} hours a week, by the student guide.</li>` : ''}<li>It isn’t an automatic A. Your professor grades your work.</li><li>One project a semester until final year, and only one study project in your degree.</li>${canProject() && nextSem(1) && !projectsShut() ? `<li>Projects run in both semesters, so you can also do one in ${nextSem(1)}.</li>` : ''}${c.type === 'HUEL' ? '<li>HSS F266 is in the official list of HUELs, so it counts as one.</li>' : ''}<li>Up to 3 projects count as DELs, and 5 in all.</li></ul><p>Sources: ${L(db.projects.rules, 'ARCD questions')} and the ${L(db.projects.guide, 'Students’ Academic Cell guide, 2023')}.</p></section></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
/** What the course is: one line at the top of its page, and the rest behind a tap. */
let about = null;
const intro = c => { const a = about?.courses[c.no]; return a ? `<p>${h(a[0])}</p>${a[1].length ? '' : '<small>We judged this from the course title. Ask the professor for the handout.</small>'}` : about === null ? '<p>Loading…</p>' : '<p>The course details didn’t load. Check your connection and open the course again.</p>'; };
const covers = c => { const a = about?.courses[c.no]; return a ? fold(a[1].length ? 'What it covers' : 'More about it', `<p>${h(a[2])}</p>${a[1].length ? `<ul class="cover">${a[1].map(x => `<li>${h(x)}</li>`).join('')}</ul>` : ''}`) : ''; };
const G = ['A', 'A-', 'B', 'B-', 'C', 'C-', 'D', 'E'], marksOf = c => about?.marks[[c.no, c.same].find(n => n && about.marks[n])], averageAt = (c, m) => (c.past ? G.indexOf(c.past.g) : m[3].findIndex(x => x != null && x <= m[2]));
/** The average student's grade in large type: from the record, else from the marks table once it has loaded. */
function average(c) {
  const p = c.past, m = marksOf(c), g = p ? p.g : G[m ? averageAt(c, m) : -1];
  return `<b>${h(g || '–')}</b><span>${g ? 'average grade' : 'no average grade on record'}${p?.up != null ? `. An A began ${Math.abs(p.up)}% ${p.up < 0 ? 'below' : 'above'} the average` : ''}</span>`;
}
/** The lowest marks for each grade the last time it was graded, with the class average's grade marked. */
function markTable(c) {
  const m = marksOf(c); if (!m) return '';
  const [year, sem, avg, cut] = m, at = averageAt(c, m), up = Math.round(cut[0] - avg);
  return `<p>The class average was <b>${avg}</b>${at >= 0 ? `, which got ${G[at] === 'A' || G[at] === 'A-' || G[at] === 'E' ? 'an' : 'a'} <b>${G[at]}</b>` : ''}. An A needed ${up > 0 ? `about ${up} marks more than that` : 'about the same'}.</p><ol class="cuts">${G.map((g, i) => `<li class="${i === at ? 'at' : ''}${cut[i] == null ? ' none' : ''}"><span>${g}</span><b>${cut[i] ?? '–'}</b>${i === at ? '<small>average</small>' : ''}</li>`).join('')}</ol><small>Semester ${sem}, ${year}. ${cut.includes(null) ? 'A dash means no one got that grade. ' : ''}Total marks differ between courses, and cut-offs change every semester.</small>`;
}
/** Past grades behind a tap: the average, and the marks table where there is one. */
const pastFold = c => { const m = about ? markTable(c) : ''; return m || c.past ? fold(m ? 'Lowest marks for each grade' : 'Past grades', (c.past ? pastBlock(c) : '') + m) : ''; };
let loading = false;
async function loadAbout() { if (about || loading) return; loading = true; try { const r = await fetch($('link[data-about]').href); if (!r.ok) throw 0; about = await r.json(); } catch { about = undefined; } loading = false; if (sheet.open && openNo && $('#about')) { const c = byNo(openNo); $('#about').innerHTML = intro(c); $('#covers').innerHTML = covers(c); $('#avg').innerHTML = average(c); $('#marks').innerHTML = pastFold(c); } if (about && route() === 'review') put('#revs', reviews()); if (about) { followTopic(); model(); save(); if ($('#topic')) { put('#f-topicDept', deptPick()); put('#topic', topicNote()); } else if (route() === 'find' && $('#list')) $('#list').innerHTML = found(); } if (about && UI.cell?.q.trim()) drawSwaps(); if (about && UI.q.trim().length > 1 && $('#list')) $('#list').innerHTML = found(); if (!about) about = null; }
const KIND = { L: 'lecture', T: 'tutorial', P: 'lab' };
/** What decides it, in a line or two: a clash or an unfinished prerequisite first, else that it fits and how its exams fall. */
function verdict(c, fit) {
  const p = M.pre(c), miss = p.state === 'missing' ? p.needs.filter(n => !n.ok) : [], out = [];
  if (!fit.ok) out.push(`${h(named(fit.reason))}.`);
  if (miss.length) out.push(`You need ${miss.map(n => h(needText(n))).join(' and ')} ${miss.every(n => n.co) ? 'before this or alongside it' : 'first'}.${miss.length === 1 && miss[0].doing ? ` You study it in ${S.sem}, so take this one later.` : ''}`);
  const ask = miss.filter(n => !n.doing); // they may have finished it as an elective, which we can't know
  if (out.length) return out.map(x => `<p class="note no">${x}</p>`).join('') + (ask.length ? `<div class="row">${ask.map(n => `<button data-a="donePre" data-v="${h(n.names[0].no)}">I’ve done ${h(n.names[0].t)}</button>`).join('')}</div>` : '');
  const d = E.sameDay(c, M.base).map(x => `The ${x.kind} is on the same day as ${x.with.map(w => h(w.title)).join(' and ')}.`);
  const need = E.sectionsFor(M.base, c), or = l => l.join(', ').replace(/, ([^,]*)$/, ' or $1');
  return `<p class="note">It fits your week${need.length ? ', if you pick the right sections' : ''}. ${d.join(' ') || (c.midsem || c.compre ? 'No exam shares a day with another.' : '')}</p>${need.length ? `<div class="need"><p>When you register, take</p><ul>${need.map(n => `<li><b>${h(n.title)}</b> ${n.not.length < n.yes.length ? `any ${KIND[n.kind]} but ${or(n.not)}` : `${KIND[n.kind]} ${or(n.yes)}`}</li>`).join('')}</ul></div>` : ''}`;
}
/** When its classes are: the sections that fit this student's week, or the first of each kind. */
function classTimes(c, wk) {
  const kinds = ['L', 'T', 'P'].map(k => [k, c.sections.filter(x => x.kind === k)]).filter(x => x[1].length), many = kinds.length > 1 || kinds[0]?.[0] !== 'L';
  return kinds.map(([k, l]) => { const x = wk?.picks.find(p => p.no === c.no && p.kind === k)?.section || l[0]; return `<p>${many ? `<i>${{ L: 'Lecture', T: 'Tutorial', P: 'Lab' }[k]}</i> ` : ''}${h(hours(x))}${l.length > 1 ? `<small>one of ${l.length} sections</small>` : ''}</p>`; }).join('') || '<p>Not in the timetable</p>';
}
/** When the course can be taken again. */
function again(c) {
  const nb = x => `<span class="nb">${x}</span>`;
  if (c.both) return `It also ran in the first semester this year${nextSem(1) ? `, so you may get it in ${nb(nextSem(1))} too` : ''}.`;
  const kind = 'It didn’t run in the first semester this year';
  return nextSem(2) ? `${kind}. After ${nb(S.sem)}, the next chance is ${nb(nextSem(2))}.` : `${kind}, ${S.sem === '3-2' && !M.dual ? `so your next chance is ${nb('4-2')}, if you do Practice School or a thesis in ${nb('4-1')}` : S.sem === '4-2' ? 'so this is your last chance' : 'so this is likely your last chance before Practice School or a thesis'}.`;
}
/** A course page. What a student decides on is on the first screen; the rest opens with a tap. */
function openCourse(no) {
  const c = byNo(no); if (c.project) return openProject(c); openNo = no; const t = M.type(c), s = M.scored.get(no), fit = M.b && t ? E.fits(M.base, c) : null, wk = fit?.ok ? E.withLunch([...M.base, c]) : null, mine = t && S.done, taken = S.taken.includes(no);
  const why = mine && s.why.length ? fold('Why it suits you', `<ul class="why">${s.why.map(w => `<li>${h(w.t)}</li>`).join('')}${s.watch.map(w => `<li class="w">${h(w)}</li>`).join('')}</ul>`) : '';
  const lines = M.b ? dayLines(c).map(l => `<p>${h(l)}.</p>`).join('') : '';
  sheet.innerHTML = `<div class="sheet">${head(c, t, `${t ? h(typeOf(c, t)) + ', ' : ''}${h(no)}, ${cr(c.U)}`, `<div id="about">${intro(c)}</div>`)}
${taken ? '<p class="note no">You marked this as taken, so it’s hidden from your suggestions.</p>' : fit ? `<div class="stackv">${verdict(c, fit)}</div>` : ''}
<div class="facts4">${mine ? `<div><b>${s.score}</b><span>out of 100, how well it suits you</span></div>` : ''}<div id="avg">${average(c)}</div>
<div><h2>Classes</h2>${classTimes(c, wk)}</div><div><h2>Exams</h2><p><i>Midsem</i> ${h(E.when(c.midsem))}</p><p><i>Compre</i> ${h(E.when(c.compre))}</p></div></div>
${howBlock(c)}
<div class="stackv"><div id="addto">${addTo(c)}</div><p>${again(c)}</p></div>
<div class="folds">${why}<div id="covers">${covers(c)}</div>${preBlock(c)}<div id="marks">${pastFold(c)}</div>${fit?.ok ? fold('See it in your week', `${week(wk.picks)}${wk.days.length ? `<p class="note no">No lunch break on ${wk.days.map(d => DAY[d]).join(' and ')}. BITS asks you to keep hour 4, 5 or 6 free every day.</p>` : ''}`) : ''}
${fold('Sections, teachers and exam slots', `<ul class="secs">${c.sections.map(x => `<li><b>${h(x.id)}</b> ${h(hours(x))}<small>${h(x.instructor)}${x.room ? ', room ' + h(x.room) : ''}</small></li>`).join('')}</ul><p><b>Midsem:</b> ${h(E.when(c.midsem, true))}<br><b>Compre:</b> ${h(E.when(c.compre, true))}</p>${lines}`)}${minorBlock(c)}${studyFrom(c)}</div>
<small>Hours and dates are from the ${h(db.semester.replace(' Semester', ' semester').toLowerCase())} timetable. ${!all.tentative ? 'They can change in a new one.' : 'It is still tentative, so check the final one before you register.'}</small>
${mine ? `<div>${taken ? `<button data-a="back" data-v="${h(no)}">Bring it back</button>` : `<button data-a="tookit" data-v="${h(no)}">I have already taken this</button>`}</div>` : ''}</div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; loadAbout();
}

/* ---------- render and events ---------- */
let shown = '';
function render() {
  const r = route(), f = document.activeElement?.id; UI.cell = null; who();
  document.body.dataset.page = r; for (const a of $('#nav').children) { if (a.hash === '#' + (['courses', 'minors'].includes(r) ? 'find' : r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } mark($('#nav'));
  if (r === 'home' && !shown && $('.start .doors') && !myWeek()) { shown = r; if (!locked() || !$('.gate')) $('.start .doors').outerHTML = doors(); knock(); return; } // already on screen: keep the opening going
  leave(); shown = location.hash;
  view.innerHTML = V[r](); if ((r === 'review' && S.rev.length) || $('#topic') || (S.topic.trim() && !S.topicDept)) loadAbout(); const el = f && document.getElementById(f); if (el) { el.focus({ preventScroll: true }); if (el.matches('input') && el.type !== 'search') el.setSelectionRange(el.value.length, el.value.length); }
  if (r === 'home') { scene(view, myWeek()); knock(); }
}
const who = () => put('#me', me() && !locked() ? `${h(me().email)} <button type="button" data-a="signOut">Sign out</button>` : '');
const redo = fn => { fn(); model(); save(); render(); };
let tt; const toastEl = $('#toast'), toast = (t, act) => { // act: [button text, action, value]. A message with a button stays longer, and waits while it is pointed at or focused
  const el = toastEl; (sheet.open ? sheet : document.body).append(el); const hide = ms => { clearTimeout(tt); tt = setTimeout(() => (act && el.matches(':hover,:focus-within') ? hide(2000) : el.classList.remove('on')), ms); };
  el.innerHTML = h(t) + (act ? ` <button data-a="${act[1]}" data-v="${h(act[2])}">${h(act[0])}</button>` : ''); el.classList.add('on'); hide(act ? 9000 : 3000);
};
const setBase = fn => redo(() => { S.base = fn(M.cdc.map(c => c.no)); });
/** Puts one more course beside the CDCs, if its classes and exams allow it. */
function addCourse(v) {
  const c = byNo(v) || bare(v), fit = E.fits(M.base, c), n = M.base.reduce((a, x) => a + (x.U || 0), 0) + (c.U || 0);
  UI.amsg = !fit.ok ? `${c.title} can’t be added. ${named(fit.reason)}.` : n > M.cap ? `${c.title} would take you to ${n + E.LIMIT - M.cap} credits. The limit is ${E.LIMIT}.` : '';
  if (UI.amsg) return put('#cdc', cdcBox());
  UI.adding = false; UI.aq = ''; redo(() => { S.added = [...S.added, v];  });
}
const A = {
  open: openCourse, close: () => sheet.close(), edit: () => { UI.edit = !UI.edit; $('#cdc').innerHTML = cdcBox(); },
  sem: v => redo(() => { S.sem = v; S.base = null; S.added = []; UI.amsg = ''; UI.adding = false; }),
  evs: v => redo(() => { S.evs = v; S.added = S.added.filter(x => x !== E.EVS); if (S.base) S.base = [...S.base.filter(x => x !== E.EVS), ...(v === S.sem ? [E.EVS] : [])]; }),
  drop: v => (v === E.EVS && S.sem === '2-2' ? A.evs('2-1') : setBase(a => a.filter(x => x !== v))), swap: v => setBase(a => [...a, v]), reset: () => redo(() => { S.base = null; S.evs = null; }),
  adding: () => { UI.adding = true; UI.amsg = ''; put('#cdc', cdcBox()); $('#f-add').focus(); }, add: addCourse, unadd: v => redo(() => { S.added = S.added.filter(x => x !== v);  }),
  tookit: v => { sheet.close(); redo(() => { S.taken = [...new Set([...S.taken, v])]; }); toast('Marked as taken and hidden', ['Undo', 'back', v]); },
  back: v => { if (sheet.open) sheet.close(); const open = $('#taken')?.open; redo(() => { S.taken = S.taken.filter(x => x !== v); }); if (open && $('#taken')) $('#taken').open = true; toast(`${byNo(v)?.title || v} is back`); },
  untake: () => { redo(() => { S.taken = []; }); toast('All of them are back'); },
  topicBy: v => redo(() => { S.topicBy = v; S.pin = '';  }), pin: v => redo(() => { S.pin = v;  }),
  proj: v => redo(() => { S.proj = v;  }),
  whyAll: () => { UI.why = UI.why.length === 5 ? [] : [0, 1, 2, 3, 4]; put('#result', result()); },
  editCell: (v, el) => { const { k, t } = el.dataset; UI.cell = { k, i: +t, q: '', at: -1, n: 8 }; drawCell(k, +t); $(`#f-${k}${t}`).focus({ preventScroll: true }); drawSwaps(); reveal($(`#f-${k}${t}`)); },
  put: v => { const { k, i } = UI.cell; UI.cell = null; if (k === 'r') return A.review(v); setCell(k, i, v); board(); $(`#c-${k}${column(k).indexOf(byNo(v))} .ct`)?.focus({ preventScroll: true }); }, swapMore: () => { UI.cell.n += 20; drawSwaps(); },
  review: v => { S.rev = [v, ...S.rev.filter(x => x !== v)].slice(0, 5); save(); if (route() !== 'review') return go('review'); drawCell('r', 0); put('#revs', reviews()); document.activeElement?.blur(); $('.rev')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); loadAbout(); },
  unreview: v => { S.rev = S.rev.filter(x => x !== v); save(); put('#revs', reviews()); },
  deg: v => { if ((v === 'dual') === !!isDual()) return; UI.deg = v; redo(() => newBranch('')); $('#f-code')?.focus(); },
  applied: v => redo(() => { S.applied = v === 'yes'; if (S.applied) S.proj = 'yes'; }),
  clearCell: (v, el) => { const { k, t } = el.dataset; setCell(k, +t, null); board(); }, clearAll: () => { S.cmp = { a: [], b: [] }; UI.why = []; save(); board(); },
  signOut: () => { signOut(); if (sheet.open) sheet.close(); location.hash === '' || location.hash === '#home' ? render() : go('home'); },
  tryTwo: () => { const s = myWeek().shows; S.cmp = { a: s[0].picks.map(p => p.c.no), b: s[1].picks.map(p => p.c.no) }; save(); board(); },
  toSide: (v, el) => { const k = el.dataset.k, cs = column(k), c = byNo(v), at = cs.indexOf(c), free = cs.indexOf(null); if (at < 0 && free < 0) return toast(`${SIDE[k]} has no credits left. Remove a course there first`); setCell(k, at < 0 ? free : at, at < 0 ? v : null); put('#addto', addTo(c)); if (route() === 'compare') board(); if (route() === 'review') put('#revs', reviews()); toast(at < 0 ? `Added to ${SIDE[k]}` : `Removed from ${SIDE[k]}`); },
  goal: v => redo(() => { S.goal = v; }), good: v => redo(() => { S.good = S.good.includes(v) ? S.good.filter(x => x !== v) : [...S.good, v]; }),
  career: v => redo(() => { S.careers = S.careers.includes(v) ? S.careers.filter(x => x !== v) : [...S.careers, v]; }), more: () => { UI.more = true; put('#fit', fitBlock()); },
  plan: v => redo(() => { if ((v === 'mba') !== (S.plan === 'mba')) S.field = ''; S.plan = v; }), field: v => redo(() => { S.field = v; }), moref: () => { UI.moref = true; put('#study', studyBlock()); },
  mail: async v => { const c = byNo(v); try { await navigator.clipboard.writeText(mail(c, c.project.profs[0])); toast('Email copied'); } catch { toast('Your browser blocked copying'); } },
  lessSug: v => { const o = $(`.sgroup[data-k=${v}] details`)?.open; delete UI.sug[v]; $('#list').innerHTML = found(); if (o) $(`.sgroup[data-k=${v}] details`).open = true; const s = $(`.sgroup[data-k=${v}]`); if (s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: 'start' }); $(`[data-a=moreSug][data-v=${v}]`)?.focus({ preventScroll: true }); },
  moreSug: v => { const o = $(`.sgroup[data-k=${v}] details`)?.open; UI.sug[v] = (UI.sug[v] || 5) + 10; $('#list').innerHTML = found(); if (o) $(`.sgroup[data-k=${v}] details`).open = true; },
  lessClash: () => { UI.clash = 8; put('#clashes', clashing()); $('#clash')?.scrollIntoView({ block: 'nearest' }); },
  lessHeld: () => { UI.held = 8; put('#helds', held()); $('#held')?.scrollIntoView({ block: 'nearest' }); },
  moreHeld: () => { UI.held = (UI.held || 8) + 12; put('#helds', held()); },
  donePre: v => { const no = openNo; redo(() => { S.taken = [...new Set([...S.taken, v])]; }); openCourse(no); toast(`${all.names[v] || byNo(v)?.title || v} is marked as done`); },
  moreClash: () => { UI.clash = (UI.clash || 8) + 12; put('#clashes', clashing()); },
  lessHits: () => { UI.n = 5; $('#list').innerHTML = found(); $('#q')?.scrollIntoView({ block: 'nearest' }); },
  moreHits: () => { UI.n += 5; $('#list').innerHTML = found(); },
  import: () => { const r = parseAny($('#imp').value), n = applyImport(r.courses); if (!n) { $('#impmsg').innerHTML = `<p class="note no">Nothing loaded. ${h(r.errors[0] || 'No line matched a known course')}.</p>`; return; } redo(() => { S.imported = r.courses; }); toast(`${n} course${n > 1 ? 's' : ''} updated`); },
  unimport: () => { S.imported = null; save(); location.reload(); }
};
/** Replaces slots, faculty and exam dates of courses we know. Returns how many changed. */
function applyImport(list) { let n = 0; for (const c of list || []) { const i = all.courses.findIndex(x => x.no === c.no); if (i >= 0) { const o = all.courses[i]; all.courses[i] = { ...o, sections: c.sections, midsem: c.midsem, compre: c.compre }; n++; } } if (n) E.EXAMS.year = null; return n; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && db) A[b.dataset.a]?.(b.dataset.v, b); else if (e.target === sheet) sheet.close(); });
// Typing in a comparison box. Pressing on the list keeps the keyboard open; leaving the box closes it.
const reveal = el => { const y = el.getBoundingClientRect().top; if (y > innerHeight * .35 || y < 80) scrollBy({ top: y - 130, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
document.addEventListener('mousedown', e => { if (e.target.closest('.swaps')) e.preventDefault(); });
document.addEventListener('focusin', e => { const d = e.target.dataset; if (!db || !('cell' in d) || (UI.cell?.k === d.k && UI.cell.i === +d.t)) return; const o = UI.cell; UI.cell = { k: d.k, i: +d.t, q: e.target.value, at: -1, n: 8 }; if (o) drawCell(o.k, o.i); drawSwaps(); reveal(e.target); });
document.addEventListener('focusout', e => { if ('cell' in e.target.dataset) setTimeout(() => { if (UI.cell && document.activeElement?.id !== `f-${UI.cell.k}${UI.cell.i}`) closeCell(); }, 0); });
document.addEventListener('keydown', e => {
  if (!UI.cell || !('cell' in e.target.dataset)) return; const n = document.querySelectorAll('.swaps [role=option]').length;
  if (e.key === 'Escape') { e.preventDefault(); const { k, i } = UI.cell; closeCell(); $(`#c-${k}${i} .ct`)?.focus({ preventScroll: true }); }
  else if (e.key === 'Enter') { e.preventDefault(); const b = $('#sw' + UI.cell.at); if (b) A.put(b.dataset.v); }
  else if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); UI.cell.at = (UI.cell.at + (e.key === 'ArrowDown' ? 1 : UI.cell.at < 0 ? 0 : -1) + n) % n; drawSwaps(); }
});
document.addEventListener('input', e => {
  if (!db) return;
  const el = e.target, d = el.dataset; if (d.f) put('#msg', '');
  if (d.f) { S[d.f] = el.value; const words = ['want', 'avoid', 'strong'].includes(d.f); if (d.f === 'explore') S.pin = ''; if (d.f === 'topicDept') S.deptSet = !!el.value; if (d.f === 'topic') { if (!el.value.trim()) S.deptSet = false; followTopic(); } if (words && d.f !== 'strong') S.goal = E.readBlanks(d.f === 'want' ? S.want : '', d.f === 'avoid' ? S.avoid : '').goal || S.goal; if (d.f === 'code') newBranch(el.value); model(); if (d.f === 'code' && M.dual) UI.deg = 'dual'; save(); 
    if (d.f === 'code') { put('#deg', degChips()); put('#sem', semBlock()); put('#project', projectBlock()); put('#cdc', cdcBox()); put('#credits', creditBox()); }
    if (d.f === 'note') put('#note', noteNote());
    if (d.f === 'topic') put('#f-topicDept', deptPick());
    if (['topic', 'topicDept', 'topicProf', 'explore'].includes(d.f)) put('#topic', topicNote());
    if (words) { put('#goals', goalChips()); put('#want', wantNote()); put('#fit', marks() ? fitBlock() : ''); }
    if (d.f === 'field') for (const b of document.querySelectorAll(`[data-a=${d.f}]`)) b.setAttribute('aria-pressed', b.dataset.v === el.value.trim());
  }
  else if ('cr' in d) { put('#msg', ''); S.cred = { ...S.cred, [d.cr]: el.value.trim() }; if (Object.values(S.cred).every(x => !x)) S.cred = null; model(); save(); put('#left', leftLine()); }
  else if ('add' in d) { UI.aq = el.value; put('#addlist', addList()); }
  else if ('cell' in d) { UI.cell = { k: d.k, i: +d.t, q: el.value, at: 0, n: 8 }; drawSwaps(); $(`#sw-${d.k}${d.t}`).scrollTop = 0; }
  else if ('q' in d) { UI.q = el.value; UI.n = 5; $('#list').innerHTML = found(); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (!db) return;
  if (e.target.id === 'home') {
    const n = +e.target.dataset.step, m = missing(n); if (m) { $('#msg').innerHTML = `<p class="note no">${m}</p>`; return; }
    if (n < LAST) return go(`find-${n + 1}`);
    const gap = firstGap(); if (gap) { go(`find-${gap}`); return; }
    S.done = true; model(); save(); go('find');
  }
});
document.addEventListener('toggle', e => { const w = e.target.dataset?.why; if (w != null) { UI.why = e.target.open ? [...new Set([...UI.why, +w])] : UI.why.filter(x => x !== +w); return; } }, true);
addEventListener('hashchange', () => { if (!db) { document.documentElement.className = 'wait'; return; } if (location.hash === '#main-start') return; if (sheet.open) sheet.close();
  const step = x => +/^#find-(\d)$/.exec(x)?.[1] || 0, was = step(shown), now = step(location.hash);
  if (was && now) { view.className = ''; render(); scrollTo(0, 0); void view.offsetWidth; view.className = now > was ? 'fwd' : 'back'; } // between questions the page only slides
  else between(() => { view.className = ''; render(); scrollTo(0, 0); }); });
// The line under the current tab follows the tab whenever its size changes: a font arriving, zoom, a turned phone, the menu appearing.
{ const ro = new ResizeObserver(() => mark($('#nav'))); for (const x of [$('#nav'), ...$('#nav').children]) ro.observe(x); }
course.name = no => all?.names[no] || db?.courses.find(c => c.no === no)?.title || '';
course.open = no => { if (db && !locked() && M.map.has(no)) A.open(no); };
async function start() {
  // The start page is already on screen (index.html).
  try { const r = await fetch($('link[rel=preload][as=fetch]').href); if (!r.ok) throw new Error(r.status); all = E.withDuals(await r.json()); }
  catch { document.documentElement.className = ''; view.innerHTML = '<section class="page"><h1>The course data didn’t load</h1><p>Check your connection and reload the page.</p></section>'; return; }
  { const b = all.branches[E.branchOf(S.code, all)]; if (b && S.base && !E.hasEvs(b)) S.base = S.base.filter(n => n !== E.EVS); }
  if (!E.OPEN.includes(S.sem)) { S.sem = `${+S.sem[0] || 2}-2`; S.base = null; S.added = []; } // saved when odd semesters could be picked
  applyImport(S.imported); model(); render(); document.documentElement.className = ''; mark($('#nav')); document.fonts?.ready.then(() => mark($('#nav')));
}
if (locked() && $('.start .doors')) { $('.start .doors').outerHTML = gate(); knock(); }
if (route() === 'home') scene(view);
start();
