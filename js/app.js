// Branch code, CGPA and career path in; one DEL, one HUEL and one OPEL out. Everything else opens only when asked for.
import * as E from './engine.js';
import { TOPICS, STYLES, SKILLS, GOALS, CAREERS, COMMON, PLANS, PLAN_AS, FIELDS, MBA_FIELDS, DAY, GRADES, FACTORS } from './taxonomy.js';
import { parseAny } from './importer.js';
import { CUTS, problem } from './grading.js';
import { curve, calc, gradeBlock, gradeForm } from './grading-view.js';

const $ = s => document.querySelector(s), h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), T = ['DEL', 'HUEL', 'OPEL'], KEY = 'electiveiq.v2';
const FRESH = { code: '', cgpa: '', career: '', goal: 'balanced', sem: '2-2', did: null, added: [], taken: [], proj: 'maybe', topicBy: 'find', topic: '', topicDept: '', topicProf: '', explore: '', pin: '', slots: null, mix: null, want: '', avoid: '', strong: '', plan: '', field: '', good: [], done: false, base: null, book: [], imported: null };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let S = { ...FRESH, ...read() }, all, odd, db, book = [], M, openNo;
const UI = { turned: {}, rival: null, rslots: null, opts: false, optN: 8, cmp: false, pickRival: false, why: [], edit: null, drop: false, adding: false, aq: '', amsg: '', more: false, moref: false, edit: false, q: '', n: 5, sug: {} };
const said = () => E.readBlanks(S.want, S.avoid, marks() ? '' : S.strong), typed = () => (S.want + S.avoid + (marks() ? '' : S.strong)).trim();
const marks = () => ['cgpa', 'light'].includes(S.goal);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage may be blocked */ } };
/** #home is the start page, #find-1 to #find-5 the questions, #find the result, so the phone's back button works between them. */
const route = () => { const x = location.hash.slice(1); return x === 'data' ? 'info' : /^find(-[1-5])?$/.test(x) ? 'find' : ['courses', 'info'].includes(x) ? x : 'home'; };
const go = x => { if (location.hash === '#' + x) { render(); scrollTo(0, 0); } else location.hash = x; };
const byNo = n => M.map.get(n);

/* ---------- model ---------- */
const did = () => ({ ...E.EXPECT[S.sem], ...S.did }), nextSem = n => ['2-1', '2-2', '3-1', '3-2', '4-1', '4-2'][E.SEMS.indexOf(S.sem) + n];
/** A first-year course being repeated: we know its units but not its hours. */
const bare = n => ({ no: n, title: all.names[n], U: all.units[n], sections: [], midsem: '', compre: '', prereq: null, dept: n.split(' ')[0], bare: true, tags: { topics: [], skills: [], styles: [] } });
function model() {
  db = E.atSem(E.isOdd(S.sem) ? odd : all, S.sem);
  const dual = /^(20\d\d)?B[1-5]A[1-9A-B]/i.test(S.code.replace(/[^0-9A-Za-z]/g, '')), code = E.branchOf(S.code, db), b = db.branches[code], courses = db.courses;
  const map = new Map(courses.map(c => [c.no, c])), put = n => { if (!map.has(n) && all.first.includes(n)) map.set(n, bare(n)); return map.get(n); };
  const cdc = b ? (S.base || b.preset).map(n => map.get(n)).filter(Boolean) : [], added = b ? S.added.map(put).filter(c => c && !cdc.includes(c)) : [], base = [...cdc, ...added];
  const p = { cgpa: S.cgpa, year: +S.sem[0], career: marks() ? '' : S.career, priority: S.goal, strengths: marks() ? S.good : said().good, want: (S.want + S.avoid).trim() ? said() : null, study: S.plan && S.field.trim() ? { plan: S.plan, field: S.field } : null, explore: S.topicBy === 'find' ? S.explore : '', topic: hasTopic() ? { title: S.topic, dept: S.topicDept, prof: S.topicProf } : null }, inBase = new Set(base.map(c => c.no));
  const curves = no => [...book.filter(r => r.no === no), ...S.book.map((r, i) => ({ ...r, mine: i })).filter(r => r.no === no)];
  const scored = new Map(courses.map(c => [c.no, E.scoreCourse(c, p, [], curves(c.no))]));
  const now = base.map(c => c.no), pre = c => E.prereqStatus(c, code, db, now);
  const type = c => c.project ? c.type : (inBase.has(c.no) ? null : E.electiveType(c, code, db)), by = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of courses) { const t = type(c); if (t && !S.taken.includes(c.no) && pre(c).state !== 'missing' && E.fits(base, c).ok) by[t].push(c); }
  for (const t of T) by[t].sort((x, y) => scored.get(y.no).score - scored.get(x.no).score);
  const proj = canProject() && b ? E.projectsFor(code, db, p) : [], best = proj.slice(0, 3), pin = proj.findIndex(x => x.c.no === S.pin); if (pin > 0) proj.unshift(...proj.splice(pin, 1)); for (const x of proj) { map.set(x.c.no, x.c); scored.set(x.c.no, x.s); }
  const repeats = b ? added.filter(c => b.before.includes(c.no) || all.first.includes(c.no)) : [], untimed = b ? b.untimed.filter(n => !S.base?.length || b.untimed.includes(n)) : [];
  M = { best, proj: proj.map(x => x.c), code, b, map, base, cdc, added, repeats, untimed, p, curves, scored, type, by, pre, dual, plan: b && !dual && E.creditPlan(b, db, S.sem, did()), cap: E.LIMIT - untimed.reduce((n, x) => n + all.units[x], 0) };
}
/** Projects start in 2-2. */
/** The student has already decided what their project is about. */
const hasTopic = () => S.topicBy === 'own' && S.proj !== 'no' && !!S.topic.trim();
const canProject = () => S.sem !== '2-1';
const mixes = () => M.mixes ||= E.mixes({ by: M.by, scored: M.scored, p: M.p, base: M.base, projects: M.proj, project: canProject() ? S.proj : 'no', plan: M.plan, cap: M.cap });
/** Every option in one fixed order, so "2 of 23" always means the same thing. First the one we lead with, then the rest by score. */
const options = () => M.options ||= (() => { const l = mixes(), first = (hasTopic() ? l.find(m => m.project) : l.find(m => !m.project)) || l[0]; return first ? [first, ...l.filter(m => m !== first)] : []; })();
const names = m => T.map(t => [t, m.slots.filter(x => x.t === t && !byNo(x.no).project).length]).filter(x => x[1]).map(([t, n]) => `${n} ${t}${n > 1 ? 's' : ''}`).concat(m.project ? [m.slots.find(x => byNo(x.no).project).t === 'DEL' ? 'a DEL project' : 'an OPEL project'] : []).join(' + ').replace(/^a/, 'A');
/** For each course in a set: everything of its type that could take its place without a clash, best first. */
const choicesFor = slots => slots.map(({ t, no }, i) => { const rest = slots.filter((_, k) => k !== i).map(x => byNo(x.no)), c = byNo(no); return { t, i, c, list: c.project ? M.proj.filter(x => x.type === t) : M.by[t].filter(x => !rest.includes(x) && E.fits([...M.base, ...rest], x).ok) }; });
/** The student's courses for this semester. Starts as the best mix without a project, unless they asked for one. */
function picks() {
  const ok = S.slots?.length && S.slots.every(({ t, no }) => { const c = byNo(no); return c && (c.project ? c.type === t && S.proj !== 'no' : M.by[t].includes(c)); }) && E.solve([...M.base, ...S.slots.map(x => byNo(x.no))]).ok;
  if (!ok) { const top = options()[0]; S.slots = top ? top.slots : []; S.mix = top?.key || null; UI.drop = true; }
  return choicesFor(S.slots);
}
/** The chosen courses as a mix, so swapping one course updates the comparison. */
const stats = slots => { const cs = slots.map(x => byNo(x.no)), pr = cs.find(c => c.project), n = t => slots.filter(x => x.t === t).length; return E.mixStats({ key: `${n('DEL')}${n('HUEL')}${n('OPEL')}${pr ? { DEL: 'd', OPEL: 'o' }[pr.type] : ''}`, slots, project: !!pr }, cs, { scored: M.scored, base: M.base, plan: M.plan, w: E.mixWeights(M.p), used: M.base.reduce((a, c) => a + (c.U || 0), 0) }); };
const mine = () => stats(S.slots);

/* ---------- pieces ---------- */
const id = c => c.no.split(':')[0], hoursOf = c => db.projects.depts[c.dept].hours;
const needText = n => n.names.map(x => x.t).join(' or ');
/** Electives that fit the week but need a course the student has not done. */
const later = t => db.courses.filter(c => M.type(c) === t && M.pre(c).state === 'missing' && E.fits(M.base, c).ok);
/** One short line for a pick. Picks never have a missing prerequisite. */
const preLine = c => { const p = M.pre(c); return p.state === 'met' ? `Prerequisite done: ${p.needs.map(needText).join(', ')}` : p.state === 'unread' ? 'Prerequisites not on our list yet' : 'No prerequisite listed'; };
const runs = c => (c.both ? 'Runs in both semesters' : `Runs in ${E.isOdd(S.sem) ? 'odd' : 'even'} semesters only`);
const WHEN = { FN: 'morning', AN: 'afternoon' }, half = t => WHEN[t.slice(0, 2)] || t, MON = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** Exams that share a date with another course in the student's semester. */
const dayLines = c => E.sameDay(c, [...M.base, ...(S.slots || []).map(x => byNo(x.no)).filter(Boolean)]).map(d => {
  const [a, b] = d.date.split('/'), x = d.kind === 'midsem' ? 'Midsem' : 'Compre';
  return `${x} is the same day as ${d.with.map(w => `${w.title} (${half(w.time) === half(d.time) ? w.time : half(w.time)})`).join(' and ')}: ${+a} ${MON[+b]}, ${d.with.some(w => half(w.time) === half(d.time)) ? d.time : half(d.time)}`;
});
function pastBlock(c) {
  const p = c.past;
  return `<div class="stats">${p.g ? `<div><b>${h(p.g)}</b><small>average grade</small></div>` : ''}${p.up != null ? `<div><b>${Math.abs(p.up)}%</b><small>an A began this far ${p.up < 0 ? 'below' : 'above'} the average</small></div>` : ''}<div><b>${p.n}</b><small>semester${p.n > 1 ? 's' : ''} on record</small></div></div><p>From the latest semester on ${h(db.curve.title)}. A high past grade does not mean the course is easy.</p>`;
}
function preBlock(c) {
  const p = M.pre(c), src = `<a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">official list</a>`;
  const says = n => (!M.b ? '' : n.ok ? (n.co ? 'done or taken alongside' : 'done') : n.doing ? `you study this in ${S.sem}, so take the course later` : n.co ? 'must be done before or alongside' : `not done by ${S.sem}`);
  return `<section><h2>Prerequisites</h2>${p.needs.length ? `<ul class="why">${p.needs.map(n => `<li${M.b && !n.ok ? ' class="w"' : ''}>${n.names.map(x => `${h(x.t)} (${h(x.no)})`).join(' or ')}${says(n) ? ': ' + says(n) : ''}</li>`).join('')}</ul>` : `<p>${p.state === 'none' ? 'None.' : p.state === 'unread' ? 'We have not read this course’s entry in the ' + src + ' yet, so look it up there before you register.' : 'This course has no entry in the ' + src + '.'}</p>`}</section>`;
}
const hours = s => { const by = {}; for (const x of s.slots) (by[x.d] ||= []).push(x.h); return Object.entries(by).map(([d, a]) => `${DAY[d]} ${a.join(', ')}`).join('; '); };
function week(sol) {
  const at = {}; let max = 10; for (const k of sol) for (const x of k.section.slots) { at[x.h + '-' + x.d] = k; max = Math.max(max, x.h); }
  let o = '<span></span>' + DAY.map(d => `<span class="d">${d}</span>`).join('');
  for (let r = 1; r <= max; r++) { o += `<span class="n">${r}</span>`; for (let d = 0; d < 6; d++) { const k = at[r + '-' + d], c = k && byNo(k.no); o += c ? `<span class="t on ${M.type(c) || 'CORE'}" title="${h(c.title)} ${h(k.section.id)}">${h(c.no).replace(' ', '<br>')}</span>` : '<span class="t"></span>'; } }
  return `<div class="week" role="group" aria-label="Weekly timetable">${o}</div>`;
}
/** Courses the student can add: repeats first, then anything else that runs this semester. */
function addable(q) {
  const code = q.replace(/\s+/g, '').toLowerCase(), hit = (n, t) => n.replace(' ', '').toLowerCase().includes(code) || t.toLowerCase().includes(q.trim().toLowerCase()), have = new Set(M.base.map(c => c.no));
  const past = n => M.b.before.includes(n) || all.first.includes(n), a = [...db.courses.map(c => [c.no, c.title]), ...all.first.filter(n => !byNo(n)?.sections?.length).map(n => [n, all.names[n]])];
  return a.filter(([n, t]) => !have.has(n) && !M.untimed.includes(n) && hit(n, t)).sort((x, y) => past(y[0]) - past(x[0])).slice(0, 5).map(([n, t]) => ({ n, t, past: past(n) }));
}
const addList = () => (UI.aq.trim().length < 2 ? '' : addable(UI.aq).map(x => `<button type="button" class="hit ${x.past ? 'OPEL' : 'CORE'}" data-a="add" data-v="${h(x.n)}"><b>${h(x.t)}</b><small>${h(x.n)}${x.past ? ', repeat' : ''}</small></button>`).join('') || `<small>No course like that runs in ${S.sem}${db.other.only.some(([n, t]) => (n + ' ' + t).toLowerCase().includes(UI.aq.trim().toLowerCase())) ? `. It runs in the ${E.isOdd(S.sem) ? 'even' : 'odd'} semester` : ''}.</small>`);
function cdcBox() {
  if (!S.code.trim()) return '';
  if (!M.b) return S.code.trim().length < 2 ? '' : '<p class="note">No CDC list for that code yet. Codes that work: ' + Object.keys(db.branches).join(', ') + '.</p>';
  const x = (c, on) => `<button type="button" class="tag" data-a="${on}" data-v="${h(c.no)}" aria-label="Remove ${h(c.title)}">${h(c.no)} ×</button>`, swap = M.b.sem[S.sem].some(n => ['ECON F211', 'MGTS F211'].includes(n));
  return `<div class="note stackv"><div class="row between"><b>${h(M.b.name)}</b><button type="button" class="inl" data-a="edit">${UI.edit ? 'Done' : 'See or edit'}</button></div><p>${UI.edit ? M.cdc.map(c => x(c, 'drop')).concat(M.untimed.map(h)).join(' ') : `${M.cdc.length + M.untimed.length} compulsory courses added for ${S.sem}`}</p>${M.untimed.length ? `<small>${h(M.untimed.join(', '))}: hours are not in the timetable we have, so clashes with ${M.untimed.length > 1 ? 'them' : 'it'} are not checked.</small>` : ''}${UI.edit ? `<small>Remove any you have already finished.${swap ? ' ECON F211 can be swapped with MGTS F211.' : ''}</small><div class="row">${S.base ? '<button type="button" data-a="reset">Reset</button>' : ''}${swap ? ['ECON F211', 'MGTS F211'].filter(n => byNo(n) && !M.base.some(c => c.no === n)).map(n => `<button type="button" data-a="swap" data-v="${n}">Add ${n}</button>`).join('') : ''}</div>` : ''}${M.b.note ? `<small>${h(M.b.note)}</small>` : ''}${M.dual ? `<small>These are your first degree’s CDCs. ${S.sem[0] === '3' ? 'In third year you also take CDCs of your second degree, so add those below.' : 'Add any others you have below.'} Credits left are worked out for single degrees only.</small>` : ''}
${M.added.length ? `<p>You added: ${M.added.map(c => x(c, 'unadd') + (M.repeats.includes(c) ? ' <small>repeat</small>' : '')).join(' ')}</p>${M.added.some(c => c.bare) ? '<small>We do not have class hours for first-year courses, so check those against your timetable.</small>' : ''}` : ''}
${UI.adding ? `<label class="add">Repeat or add a course<input id="f-add" data-add value="${h(UI.aq)}" type="search" placeholder="Course ID or name" autocomplete="off"></label><div id="addlist" class="stackv">${addList()}</div>` : `<div><button type="button" class="tag" data-a="adding">+ Repeat or add a course</button></div>`}${UI.amsg ? `<small class="warn" role="status">${h(UI.amsg)}</small>` : ''}</div>`;
}
/** Elective courses finished so far, and what that leaves in the degree. */
function creditBox() {
  if (!M.b || M.dual) return ''; // a second degree changes the count, and its chart is not loaded
  const d = did(), p = M.plan, step = (k, t) => `<div class="step ${t}"><span>${t}s</span><div><button type="button" data-a="did" data-v="-1" data-k="${k}" aria-label="One fewer ${t}" ${d[k] ? '' : 'disabled'}>−</button><b>${d[k]}</b><button type="button" data-a="did" data-v="1" data-k="${k}" aria-label="One more ${t}" ${d[k] > 8 ? 'disabled' : ''}>+</button></div></div>`;
  return `<div class="stackv" role="group" aria-labelledby="el"><span class="lab" id="el">Electives you have finished</span><div class="steps">${step('h', 'HUEL')}${step('d', 'DEL')}${step('o', 'OPEL')}</div><small>${p.left} of about ${p.total} credits left.${S.taken.length ? ` <button type="button" class="inl" data-a="untake">Show the ${S.taken.length} you marked as taken</button>` : ''}</small></div>`;
}

/* ---------- form pieces, each redrawn on its own so typing is never interrupted ---------- */
const chip = (a, v, t, on) => `<button type="button" data-a="${a}" data-v="${h(v)}" aria-pressed="${on}">${h(t)}</button>`;
/** The student's own department first, then the common ones, then the rest. */
const ranked = list => { const d = M.b?.depts || [], r = c => (c.d.some(x => d.includes(x)) ? 0 : COMMON.includes(c.name) ? 1 : 2); return [...list].sort((a, b) => r(a) - r(b)); };
const few = (list, n, cur) => { const a = ranked(list), top = a.slice(0, n), on = a.find(c => c.name === cur); return on && !top.includes(on) ? [...top, on] : top; };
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
  if (lost.length) out.push(`We could not match ${lost.join(' or ')}. Try a subject or skill, such as finance or coding.`);
  return out.length ? `<small>${h(out.join(' '))}</small>` : '';
}
const blank = (k, t, eg) => `<label class="blank" id="b-${k}"><span>${t}</span><input id="f-${k}" data-f="${k}" value="${h(S[k])}" maxlength="100" placeholder="${eg}" autocomplete="off"></label>`;
function fitBlock() {
  if (marks()) return `<div class="stackv" role="group" aria-labelledby="sl"><span class="lab" id="sl">What do you score well in?</span><div class="chips">${Object.entries(SKILLS).map(([k, t]) => chip('good', k, t, S.good.includes(k))).join('')}</div></div>`;
  const c = x => chip('career', x.name, x.name, S.career === x.name), groups = [...new Set(CAREERS.map(x => x.g))];
  return `<div class="stackv"><label>Career path<input id="f-career" data-f="career" value="${h(S.career)}" placeholder="Type yours, or pick one" autocomplete="off"></label>${UI.more ? groups.map(g => `<small class="grp">${g}</small><div class="chips">${ranked(CAREERS.filter(x => x.g === g)).map(c).join('')}</div>`).join('') : `<div class="chips">${few(CAREERS, 5, S.career).map(c).join('')}<button type="button" data-a="more">More</button></div>`}</div>`;
}
function studyBlock() {
  const list = S.plan === 'mba' ? MBA_FIELDS : FIELDS, all = UI.moref || S.plan === 'mba';
  return `<div class="stackv" role="group" aria-labelledby="pl"><span class="lab" id="pl">Studying further after BITS?</span><div class="chips">${PLANS.map(([k, t]) => chip('plan', k, t, S.plan === k)).join('')}</div></div>${S.plan ? `<div class="stackv"><label>In which field?<input id="f-field" data-f="field" value="${h(S.field)}" placeholder="Type yours, or pick one" autocomplete="off"></label><div class="chips">${(all ? ranked(list) : few(list, 5, S.field)).map(x => chip('field', x.name, x.name, S.field === x.name)).join('')}${all ? '' : '<button type="button" data-a="moref">More</button>'}</div></div>` : ''}`;
}
const PROJECT = [['yes', 'Yes'], ['no', 'No'], ['maybe', 'Show me both']];
const semBlock = () => `<div class="stackv" role="group" aria-labelledby="sm"><span class="lab" id="sm">Which semester are you planning?</span><div class="chips">${E.SEMS.map(x => chip('sem', x, x, S.sem === x)).join('')}</div></div>`;
/** What we make of the topic or the interest, redrawn while they type. */
function topicNote() {
  if (!M.b || !M.proj.length) return '';
  const type = c => (c.type === 'DEL' ? 'a DEL' : 'an OPEL');
  if (S.topicBy === 'own') {
    if (!hasTopic()) return '';
    const c = M.proj[0], a = c.project;
    return `<small>${h(id(c))}, which counts as ${type(c)}.${a.area ? ` Closest listed area: ${h(a.area)}.` : ''}${!a.named && a.profs.length ? ` Professors in it: ${h(a.profs.join(', '))}.` : ''}</small>`;
  }
  const lost = S.explore.trim().length > 2 && !(M.best[0].wish > .15);
  return `${lost ? '<small>No listed area matches that. Try another word, or choose “I have a topic” to use your own.</small>' : ''}<small class="grp">${S.explore.trim() && !lost ? 'Closest projects' : 'Best for you so far'}</small>${M.best.map(({ c }) => `<button type="button" class="hit PROJ" data-a="pin" data-v="${h(c.no)}" aria-pressed="${c === M.proj[0]}"><b>${h(c.title)}</b><small>${h(id(c))}, counts as ${type(c)}</small></button>`).join('')}`;
}
const deptPick = () => { const at = hasTopic() && M.b ? M.proj[0]?.dept : M.b && E.projectHome(M.b); return Object.entries(db.projects.depts).map(([k, d]) => `<option value="${k}" ${k === (S.topicDept || at) ? 'selected' : ''}>${h(d.name)}</option>`).join(''); };
const projectBlock = () => `<div class="stackv" role="group" aria-labelledby="pj"><span class="lab" id="pj">Taking a project (SOP)?</span>${canProject() ? `<div class="chips">${PROJECT.map(([k, t]) => chip('proj', k, t, S.proj === k)).join('')}</div><small>3 credits with a professor, and no exams.</small>${S.proj === 'no' ? '' : `<div class="chips">${chip('topicBy', 'find', 'Find one for me', S.topicBy === 'find')}${chip('topicBy', 'own', 'I have a topic', S.topicBy === 'own')}</div>
<div class="blanks">${S.topicBy === 'own' ? blank('topic', 'My topic is', 'fatigue of 3D-printed parts') + `<label class="blank"><span>Department</span><select id="f-topicDept" data-f="topicDept">${deptPick()}</select></label>` + blank('topicProf', 'Professor', 'if you know who') : blank('explore', 'Interested in', 'drones, batteries')}</div><div id="topic" class="stackv" aria-live="polite">${topicNote()}</div>`}` : '<small>Projects start from 2-2, so there are none this semester.</small>'}</div>`;
/* ---------- comparing mixes ---------- */
/** Hours a week a set of electives takes: classes, plus the project hours in the student guide. */
function weekly(cs) {
  let cls = 0, lo = 0, hi = 0, known = true;
  for (const c of cs) {
    if (c.project) { const n = (hoursOf(c)?.match(/\d+/g) || []).map(Number); if (n.length) { lo += Math.min(...n); hi += Math.max(...n); } else known = false; }
    else { const k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length; cls += Object.values(k).reduce((a, b) => a + b, 0); }
  }
  return { sum: known ? cls + (lo + hi) / 2 : null, text: `${cls + lo}${hi > lo ? ` to ${cls + hi}` : ''} hours`, sub: hi ? `${cls} in class plus study at home, ${lo}${hi > lo ? ` to ${hi}` : ''} on the project` : 'in class, plus study at home' };
}
/** The rows of the comparison: a question in plain words, each side's real value, and what the difference means. win: -1 left, 1 right, 0 level or not a matter of better. */
function rows(A, B, b) {
  const n1 = x => (Number.isInteger(x) ? x : x.toFixed(1)), diff = (l, rr, less, say) => (l == null || rr == null || Math.abs(l - rr) < .01 ? 0 : (l < rr) === less ? -1 : 1);
  const who = w => (w < 0 ? 'Yours' : 'The other option'), fit = m => Math.round(m.part.fit * 100), wa = weekly(A.courses), wb = weekly(B.courses), f = diff(fit(A), fit(B), false), mixed = A.project !== B.project, w = mixed ? 0 : diff(wa.sum, wb.sum, true), e = diff(A.same, B.same, true);
  const grade = m => { const g = m.courses.filter(c => !c.project).map(c => c.past?.g), all = g.length && g.every(Boolean); return { v: all ? g.reduce((a, x) => a + GRADES[x], 0) / g.length : null, text: m.courses.map(c => `${h(id(c))}: <b>${c.project ? 'set by your professor' : h(c.past?.g || 'no record')}</b>`).join('<br>') }; }, ga = grade(A), gb = grade(B), g = diff(ga.v, gb.v, false);
  const days = m => m.courses.flatMap(c => E.sameDay(c, [...M.base, ...m.courses]).map(d => `${id(c)} ${d.kind}, with ${d.with.map(x => x.no).join(' and ')}`)), cr = m => m.courses.reduce((a, c) => a + c.U, 0), d = cr(B) - cr(A);
  const cell = (v, sub, bar) => `<b>${v}</b>${bar != null ? `<i class="bar2" style="--p:${bar}%" aria-hidden="true"></i>` : ''}${sub ? `<small>${sub}</small>` : ''}`;
  return [
    ['How well does it suit you?', 'Out of 100, from your career, interests, strengths and priorities', cell(fit(A), '', fit(A)), cell(fit(B), '', fit(B)), f, f ? `${who(f)} is ${Math.abs(fit(A) - fit(B))} point${Math.abs(fit(A) - fit(B)) === 1 ? '' : 's'} higher` : 'Both suit you equally'],
    ['How much time a week?', 'For these electives only', cell(wa.text, wa.sub), cell(wb.text, wb.sub), w, mixed ? 'Hard to compare: class hours leave out study at home, project hours include everything' : wa.sum == null || wb.sum == null ? 'Project hours are not known for one of them' : w ? `${who(w)} takes about ${n1(Math.abs(wa.sum - wb.sum))} hour${Math.abs(wa.sum - wb.sum) === 1 ? '' : 's'} less` : 'Both take the same time'],
    ['Any two exams on one day?', 'With your compulsory courses or each other', cell(A.same ? `${A.same} day${A.same > 1 ? 's' : ''}` : 'None', h(days(A).join('; '))), cell(B.same ? `${B.same} day${B.same > 1 ? 's' : ''}` : 'None', h(days(B).join('; '))), e, e ? `${who(e)} has ${Math.abs(A.same - B.same)} fewer` : A.same ? 'The same number' : 'Neither has any'],
    ['What did the average student get?', 'Last time on record. It does not mean the course is easy', `<span>${ga.text}</span>`, `<span>${gb.text}</span>`, g, ga.v == null || gb.v == null ? 'Not enough records to compare' : g ? `${who(g)} had the higher average grade` : 'The same average grade'],
    ['How many credits?', 'More credits finish your degree sooner, but add work now', cell(cr(A), `${A.units + E.LIMIT - M.cap} of ${E.LIMIT} units with your CDCs`), cell(cr(B), `${B.units + E.LIMIT - M.cap} of ${E.LIMIT} units with your CDCs`), 0, d ? `${who(d > 0 ? 1 : -1)} has ${Math.abs(d)} more` : 'The same credits']
  ];
}
/** The working behind one row of the comparison, course by course. */
function because(i, m) {
  const block = (c, html) => `<div class="wc"><b>${h(c.title)}</b>${html}</div>`, li = a => (a.length ? `<ul class="why">${a.join('')}</ul>` : ''), all = [...M.base, ...m.courses];
  if (i === 0) return m.courses.map(c => { // the score taken apart: how much each thing counts, and how the course does on it
    const s = M.scored.get(c.no), w = s.weights, on = Object.keys(w).filter(k => w[k] > 0), sum = on.filter(k => s.factors[k] != null).reduce((a, k) => a + w[k], 0), known = on.filter(k => s.factors[k] != null).sort((a, b) => w[b] - w[a]), blank = on.filter(k => s.factors[k] == null), off = c.project?.chosen ? 0 : Math.round(known.reduce((a, k) => a + w[k] * s.factors[k], 0) / sum * 100) - s.score;
    return block(c, `<small>${s.score} out of 100${c.project?.chosen ? '. You chose this topic yourself, so it starts high' : ''}</small><div class="fx">${known.map(k => `<span>${FACTORS[k]}<small>counts ${Math.round(w[k] / sum * 100)}%</small></span><i class="bar2" style="--p:${Math.round(s.factors[k] * 100)}%"></i><b>${Math.round(s.factors[k] * 100)}</b>`).join('')}</div>${off > 1 ? `<small>Then ${off} points come off, because ${/ F4/.test(c.no) && +S.sem[0] < 3 ? 'it is a 400-level course and you are in second year' : c.unread ? 'we have not read its prerequisites yet' : marks() && s.factors.grading == null ? 'it has no past grading on record' : 'it is a higher-level course'}.</small>` : ''}${li([...s.why.map(x => `<li>${h(x.t)}</li>`), ...s.watch.map(x => `<li class="w">${h(x)}</li>`)])}${blank.length ? `<small>Left out, because we do not know: ${blank.map(k => E.low(FACTORS[k])).join(', ')}.</small>` : ''}`);
  }).join('');
  if (i === 1) return m.courses.map(c => { if (c.project) return block(c, `<small>${hoursOf(c) ? `${h(hoursOf(c))} hours a week, by the student guide. That includes reading, work and meetings` : 'Hours for this department are not in the guide'}.</small>`); const k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length; return block(c, `<small>${Object.entries(k).map(([a, n]) => `${n} ${{ L: 'lecture', T: 'tutorial', P: 'lab' }[a]} hour${n > 1 ? 's' : ''}`).join(', ')}. ${c.U} units.</small>`); }).join('') + '<small>From the official timetable. Study at home is not measured, so it is not counted.</small>';
  if (i === 2) return m.courses.map(c => { if (c.project) return block(c, '<small>No midsem or compre.</small>'); const d = E.sameDay(c, all), one = k => `${k === 'midsem' ? 'Midsem' : 'Compre'} ${E.when(c[k])}`; return block(c, `<small>${one('midsem')}. ${one('compre')}.</small>${li(d.length ? d.map(x => `<li class="w">${x.kind === 'midsem' ? 'Midsem' : 'Compre'} shares the day with ${h(x.with.map(o => `${o.title} (${o.time.startsWith('FN') ? 'morning' : 'afternoon'})`).join(' and '))}</li>`) : ['<li>No other exam on those days</li>'])}`); }).join('');
  if (i === 3) return m.courses.map(c => { const p = c.past; return block(c, c.project ? '<small>Your professor grades the work, so there is no class average.</small>' : p ? `<small>Average grade ${h(p.g || 'not on record')}.${p.up != null ? ` An A began ${Math.abs(p.up)}% ${p.up < 0 ? 'below' : 'above'} the average.` : ''} ${p.n} semester${p.n > 1 ? 's' : ''} on record.</small>` : '<small>No grading on record, so it is left out rather than guessed.</small>'); }).join('') + `<small>From <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>. Grades change with the professor and the class.</small>`;
  const p = M.plan, left = p && { ...p.electives }, K = { HUEL: 'h', DEL: 'd', OPEL: 'o' };
  return m.slots.map(x => { const c = byNo(x.no), k = K[x.t], n = left && (left[k] > 0 ? (left[k]--, `Counts as one of your ${x.t}s`) : left.o > 0 ? (left.o--, `Your ${x.t}s are done, so it counts as an OPEL`) : 'Extra: your electives are already complete'); return block(c, `<small>${c.U} units. ${n || `Counts as ${x.t === 'OPEL' ? 'an' : 'a'} ${x.t}`}.</small>`); }).join('') + (left ? `<small>After this you would still need ${left.h} HUEL${left.h === 1 ? '' : 's'}, ${left.d} DEL${left.d === 1 ? '' : 's'} and ${left.o} OPEL${left.o === 1 ? '' : 's'}.</small>` : '');
}
/** The one thing that decided the overall match, and the best point of the side that lost. */
function decider(A, B, win) {
  const w = E.mixWeights(M.p), good = win < 0 ? A : B, bad = win < 0 ? B : A, d = E.MIXKEYS.filter(k => good.part[k] != null && bad.part[k] != null).map(k => [k, w[k] * (good.part[k] - bad.part[k])]).sort((a, b) => b[1] - a[1]);
  const hu = m => m.slots.some(x => x.t === 'HUEL'), say = { fit: 'suits you more', load: 'is lighter', exams: 'has fewer exams on shared days', grading: 'has higher past grades', degree: hu(good) && !hu(bad) && M.plan?.electives.h ? 'includes a HUEL, which the official chart expects by second year' : good.courses.length !== bad.courses.length ? 'gets more of your electives done' : 'covers more of the electives you still need' };
  if (!d.length || d[0][1] <= 0) return '';
  return `Mainly because it ${say[d[0][0]]}${d.at(-1)[1] < -.5 ? `, even though the other one ${say[d.at(-1)[0]]}` : ''}.`;
}
/** The courses offered while typing over a name in the comparison: same category, already fitting the rest of that side. */
const swapSlots = k => (k === 'a' ? S.slots : UI.rslots.slots);
function swaps() {
  const { k, i, q } = UI.edit, x = choicesFor(swapSlots(k))[i], kind = x.c.project ? 'project' : x.t, l = E.findCourses(x.list.filter(c => c !== x.c), q), show = l.slice(0, UI.edit.n); UI.edit.at = Math.min(UI.edit.at, show.length - 1);
  if (!l.length) { const out = !x.c.project && E.findCourses(M.by[x.t].filter(c => c !== x.c), q)[0]; return `<p>${out ? `${h(out.title)} is suggested for you, but it clashes with or repeats the other course on this side.` : E.findCourses([x.c], q).length ? 'That is the one already shown.' : `No suggested ${kind} matches “${h(q)}”.`}</p>`; }
  return show.map((c, n) => `<button id="sw${n}" role="option" tabindex="-1" data-a="swapTo" data-v="${h(c.no)}" aria-selected="${n === UI.edit.at}"><b>${h(c.title)}</b><small>${h(id(c))}, suits you ${M.scored.get(c.no).score}/100${c.past?.g ? `, average grade ${h(c.past.g)}` : ''}</small></button>`).join('') + (l.length > show.length ? `<button class="mo" tabindex="-1" data-a="swapMore">Show more (${l.length - show.length})</button>` : '');
}
function drawSwaps() { put('#swaps', swaps()); const f = $('#f-swap'); if (UI.edit.at >= 0) { f.setAttribute('aria-activedescendant', 'sw' + UI.edit.at); $('#sw' + UI.edit.at)?.scrollIntoView({ block: 'nearest' }); } else f.removeAttribute('aria-activedescendant'); }
/** Puts course `no` in place `t` of one side, keeping what was tapped where it was on screen. */
function setSlot(k, t, no, sel) {
  const y = $('.ctop').getBoundingClientRect().top, next = swapSlots(k).map((s, i) => (i === +t ? { ...s, no } : s)); UI.edit = null;
  if (k === 'a') { S.slots = next; save(); render(); } else { UI.rslots.slots = next; put('#arena', arena()); }
  scrollBy(0, $('.ctop').getBoundingClientRect().top - y); $(sel)?.focus({ preventScroll: true });
}
function closeSwap(focus) { if (!UI.edit) return; const { k, i } = UI.edit; UI.edit = null; put('#arena', arena()); if (focus) $(`[data-a=swap][data-k=${k}][data-t="${i}"]`)?.focus({ preventScroll: true }); }
function table(A, B, b) {
  const l = rows(A, B, b), up = l.filter(x => x[4] > 0).length, down = l.filter(x => x[4] < 0).length, win = Math.abs(A.score - B.score) < .005 ? 0 : A.score > B.score ? -1 : 1;
  const side = (m, k) => `<div class="cset">${choicesFor(m.slots).map(({ t, c, list, i }) => { const at = list.indexOf(c), kind = c.project ? 'project' : t, who = k === 'a' ? 'yours' : 'the other option', on = UI.edit?.k === k && UI.edit.i === i; return `<article class="ctile ${c.project ? 'PROJ' : t}"><button class="cid" data-a="open" data-v="${h(c.no)}" aria-label="Details of ${h(c.title)}">${c.project ? 'Project' : t}, <u>${h(id(c))}</u></button>${on ? `<div class="cs"><input id="f-swap" data-swap maxlength="60" value="${h(UI.edit.q)}" placeholder="Type a name" role="combobox" aria-expanded="true" aria-controls="swaps" aria-autocomplete="list" aria-label="Another ${kind} for ${who}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><div class="swaps ${k}" id="swaps" role="listbox" aria-label="Suggested ${kind}s">${swaps()}</div></div>` : `<button class="ct" data-a="swap" data-k="${k}" data-t="${i}" aria-label="${h(c.title)}. Change this ${kind} for ${who}">${h(c.title)}</button>`}${list.length > 1 ? `<div class="cpg"><button data-a="cturn" data-k="${k}" data-t="${i}" data-v="-1" aria-label="Previous ${kind} for ${who}">‹</button><span>${at + 1}/${list.length}</span><button data-a="cturn" data-k="${k}" data-t="${i}" data-v="1" aria-label="Next ${kind} for ${who}">›</button></div>` : ''}</article>`; }).join('')}</div>`;
  const head = win ? `${win < 0 ? 'Yours' : 'The other option'} is the better match overall` : 'They are about equal overall', part = [down && `yours is better on ${down}`, up && `the other on ${up}`].filter(Boolean).join(' and ');
  return `<div class="ctop"><h3>Yours<small>${h(names(A))}</small></h3><h3>${b}<small>${h(names(B))}</small></h3>${side(A, 'a')}${side(B, 'b')}</div><p class="hint">Tap a course name to type another one.</p>
<p class="verdict" aria-live="polite"><b>${head}.</b> ${win ? decider(A, B, win) + ' ' : ''}${part ? `Of the five below, ${part}.` : 'The five below come out level.'}</p><div class="row mid"><button data-a="whyAll">${UI.why.length === l.length ? 'Hide the details' : 'Why? Show the details'}</button></div>
<div class="crow">${l.map(([q, sub, x, y, w, say], i) => `<section><div class="cq"><h3>${q}</h3><small>${sub}</small></div><div class="cv ${w < 0 ? 'win' : w > 0 ? 'dim' : ''}">${x}${w < 0 ? '<em>Better</em>' : ''}</div><div class="cv r ${w > 0 ? 'win' : w < 0 ? 'dim' : ''}">${y}${w > 0 ? '<em>Better</em>' : ''}</div><p>${say}</p><details class="why2" data-why="${i}" ${UI.why.includes(i) ? 'open' : ''}><summary>Why?</summary><div class="wy"><div><h4>Yours</h4>${because(i, A)}</div><div><h4>${b}</h4>${because(i, B)}</div></div></details></section>`).join('')}</div>`;
}
/** Which option is on screen, a way to step through all of them, and the full list when asked for. */
function chooser() {
  const l = options(); if (l.length < 2) return '';
  const key = mine().key, at = l.findIndex(m => m.key === key), here = l[at], own = !here || here.slots.some((x, i) => x.no !== S.slots[i]?.no);
  // When a project is only a maybe, there are two bests: one with it and one without.
  const top = mixes()[0], split = l[0] !== top, tag = m => (!split ? (m === l[0] ? 'best for you' : '') : m === l[0] ? 'best without a project' : m === top ? 'best with a project' : '');
  const row = (m, i) => `<button class="opt" data-a="option" data-v="${i}" aria-pressed="${i === at}"><span class="mini" aria-hidden="true">${m.slots.map(x => `<i class="${byNo(x.no).project ? 'PRJ' : x.t}"></i>`).join('')}</span><span><b>${h(names(m))}${tag(m) ? `, ${tag(m)}` : ''}</b><small>${h(m.courses.map(c => c.title).join(', '))}</small></span></button>`;
  return `<div class="chooser"><button data-a="option" data-v="${at - 1}" aria-label="Previous option" ${at < 1 ? 'disabled' : ''}>‹</button><div aria-live="polite"><b>${h(names(mine()))}</b><small>${at < 0 ? 'Your own' : `${at + 1} of ${l.length}`}${own ? ', changed by you' : tag(here) ? ', ' + tag(here) : ''}</small></div><button data-a="option" data-v="${at + 1}" aria-label="Next option" ${at >= l.length - 1 ? 'disabled' : ''}>›</button></div>
<div class="row mid"><button data-a="options" aria-expanded="${UI.opts}">${UI.opts ? 'Hide the list' : `See all ${l.length} options`}</button></div>${UI.opts ? `<div class="opts">${l.slice(0, UI.optN).map(row).join('')}${l.length > UI.optN ? `<button data-a="moreOpts">Show more</button>` : ''}</div>` : ''}`;
}
/** Two options side by side. Arrows under "Yours" change the student's own course; those under the other side only change what is being compared. */
function rival() {
  const l = options(), me = mine(), rest = l.filter(m => m.key !== me.key); if (!rest.length) return null;
  const B = rest.find(m => m.key === UI.rival) || (S.proj === 'maybe' && !me.project && rest.find(m => m.project)) || rest[0]; UI.rival = B.key;
  const ok = UI.rslots?.key === B.key && UI.rslots.slots.every(x => { const c = byNo(x.no); return c && (c.project ? c.type === x.t : M.by[x.t].includes(c)); });
  if (!ok) UI.rslots = { key: B.key, slots: B.slots };
  return { A: me, B: stats(UI.rslots.slots), rest };
}
const titles = m => m.courses.map(c => c.title).join(' and ');
function arena() {
  const x = rival(); if (!x) return '';
  const { A, B, rest } = x, row = m => `<button class="opt" data-a="${m === B ? 'pickRival' : 'rival'}" data-v="${m.key}" ${m === B ? `aria-expanded="${UI.pickRival}"` : ''}><span class="mini" aria-hidden="true">${m.slots.map(y => `<i class="${byNo(y.no).project ? 'PRJ' : y.t}"></i>`).join('')}</span><span><b>${h(titles(m))}</b><small>${h(names(m))}</small></span>${m === B ? `<em>${UI.pickRival ? 'Close' : 'Change'}</em>` : ''}</button>`;
  return `<div class="stackv"><b class="with">Comparing yours with</b><div class="opts">${row(B)}${UI.pickRival ? rest.filter(m => m.key !== B.key).slice(0, UI.optN).map(row).join('') + (rest.length - 1 > UI.optN ? '<button data-a="moreRivals">Show more</button>' : '') : ''}</div></div>${table(A, B, 'Other option')}<div class="row mid"><button class="pri" data-a="useRival">Use the other option</button></div>`;
}
/** The degree as tiles: finished, this semester, still to come. */
function degree() {
  if (!M.plan) return '';
  const p = M.plan, d = did(), n = M.b.need, now = t => S.slots.filter(x => x.t === t).length, row = (t, k) => { const got = Math.min(d[k], n[k]), add = Math.min(now(t), n[k] - got); return `<div class="deg ${t}"><span>${t}s</span><div aria-hidden="true">${Array.from({ length: n[k] }, (_, i) => `<i class="${i < got ? 'done' : i < got + add ? 'now' : ''}" style="--i:${i}"></i>`).join('')}</div><small>${got + add} of ${n[k]}</small></div>`; };
  const after = p.left - p.now - 3 * Math.min(S.slots.length, p.courses);
  return `<section class="degree"><h2>${p.left} credits left in your degree</h2>${row('HUEL', 'h')}${row('DEL', 'd')}${row('OPEL', 'o')}<p>${p.courses ? `You have ${p.courses} elective${p.courses > 1 ? 's' : ''} left over ${p.sems} semester${p.sems > 1 ? 's' : ''}, counting this one. The official chart would have you take ${p.pace > 4 ? 'as many as fit' : p.pace} now${p.pace < 3 && p.courses > p.pace ? '. More now means a lighter third year' : ''}.` : 'You have finished your electives. Anything more is extra.'} After ${S.sem}, ${after} credits remain, including ${p.ps} for Practice School II.</p></section>`;
}
const put = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };

/** Everything that used to crowd the other pages. Each answer opens on its own. */
function info() {
  return `<section class="page"><h1>How it works</h1><div class="stackv"><details class="fold"><summary>What are DELs, HUELs and OPELs?</summary><div class="stackv"><p>A <b>DEL</b> is an elective from your own department. A <b>HUEL</b> is a humanities elective. An <b>OPEL</b> is an open elective, from almost any department.</p><p>A degree needs 3 HUELs, 4 to 6 DELs and about 5 OPELs. Your compulsory courses are called <b>CDCs</b>.</p><p>Your own department’s electives count as DELs, plus the courses from other departments in the <a href="${h(db.dels.url)}" target="_blank" rel="noopener">official course lists</a>. Newer courses may not be in those lists yet, so confirm in the ERP.</p></div></details><details class="fold"><summary>How are my electives chosen?</summary><div class="stackv"><p>We take out every course that clashes with your CDCs or needs something you have not done. Then we rank the rest by what you said matters most, your career, your further studies and past grading.</p><p>Two exams on one day are allowed, and we tell you when that happens. Two at the same time are not.</p><p>How a course links to a career or a field of study, its likely assessment and its workload. These come from course titles and class hours, not handouts. </p><p>We assume you passed every CDC before the semester you pick, and leave out any elective that needs more. ${db.courses.filter(c => !c.prereq && !c.unread).length} loaded courses have no entry in the official list${db.courses.some(c => c.unread) ? `, and we have not read the entries of ${db.courses.filter(c => c.unread).length} courses that only run in odd semesters` : ''}. Their pages say so.</p></div></details><details class="fold"><summary>How do projects (SOPs) work?</summary><div class="stackv"><p>A project is 3 credits of work with a professor instead of a class. There is no midsem or compre. You can take one a semester, from 2-2. In your own department it counts as a DEL, elsewhere as an OPEL.</p><p>Rules come from the <a href="${h(db.projects.rules)}" target="_blank" rel="noopener">ARCD questions page</a>, areas and hours from the <a href="${h(db.projects.guide)}" target="_blank" rel="noopener">Students’ Academic Cell guide</a> of 2023, and Mechanical professors from the <a href="${h(db.projects.faculty)}" target="_blank" rel="noopener">department</a>. Other departments’ professors are not loaded yet.</p></div></details><details class="fold"><summary>What does comparing mixes mean?</summary><div class="stackv"><p>Each option starts with its best courses for you. You can change any course on either side with the arrows.</p><p>The table shows the real numbers: how well it suits you, hours a week, exams on the same day, past grades and credits. The overall match weighs these by what you said matters most. That weighting is ours.</p><p>Arrows under “Yours” change your own courses. Arrows on the other side change only the comparison, until you tap “Use the other option”. Tap “Why?” on any row to see the working. Tap a course name there to type another one. Open any course to read what it is and what it covers.</p></div></details><details class="fold"><summary>How are my credits left worked out?</summary><div class="stackv"><p>Added up from the same charts: your CDCs, 3 HUELs, 4 to 6 DELs, 5 open electives and Practice School II (20 credits; a thesis is 16). Electives are counted at 3 credits each, so it is an estimate. Your ERP performance sheet has the exact number.</p></div></details><details class="fold"><summary>Where does the data come from?</summary><div class="stackv"><p>Course names, units, faculty, slots and exam dates come from the <a href="${h(db.source.url)}" target="_blank" rel="noopener">${h(db.source.title)}</a>. CDC lists come from <a href="${h(db.structure.url)}" target="_blank" rel="noopener">${h(db.structure.title)}</a>. Prerequisites come from the <a href="${h(db.prereqs.url)}" target="_blank" rel="noopener">${h(db.prereqs.title)}</a>. ${db.courses.length} courses are loaded for ${S.sem}.</p><p>2-1 and 3-1 use the <a href="${h(E.isOdd(S.sem) ? db.source.url : db.other.url)}" target="_blank" rel="noopener">odd-semester timetable</a>, and 2-2 and 3-2 use the <a href="${h(E.isOdd(S.sem) ? db.other.url : db.source.url)}" target="_blank" rel="noopener">even-semester one</a>. That is one year of each, and departments can change it.</p><p>The average grade and how far an A sat above it come from <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>, for the latest semester it has. ${db.courses.filter(c => c.past).length} of our courses have this. It shows the past, not a promise.</p><p><b>Not here yet:</b> the Second Semester 2026-27 timetable, which is not out yet, class hours of first-year courses, and 4-1.</p></div></details><details class="fold"><summary>Load a new timetable</summary><div class="stackv"><p>One section per line: <code>GS F232|Introductory Psychology|3 - 3|L1|Faculty|6155|M W F 8|10/03 FN1|05/05 FN</code>. JSON from a timetable generator may also work. It changes the slots on this device only.</p><textarea id="imp" rows="5" aria-label="Timetable rows"></textarea><div class="row"><button data-a="import">Load</button>${S.imported ? '<button data-a="unimport">Go back to the built-in timetable</button>' : ''}</div><div id="impmsg"></div></div></details></div></section>`;
}
/* ---------- pages ---------- */
const V = {
  home: () => `<section class="start"><div class="drop" aria-hidden="true"><i class="CORE"></i><i class="DEL"></i><i class="HUEL"></i><i class="OPEL"></i></div><h1>Pick the right electives</h1><div class="doors"><a class="door main" href="${S.done && M.b ? '#find' : '#find-1'}"><b>${S.done && M.b ? 'See my electives' : 'Find my electives'}</b><span>${S.done && M.b ? h(`${M.code} in ${S.sem}`) : 'Takes a minute'}</span></a><a class="door" href="#courses"><b>Look up a course</b><span>Grades, slots and exams</span></a></div>${S.done && M.b ? '<a class="quiet" href="#find-1">Change my answers</a>' : ''}</section>`,
  find() {
    const at = +location.hash.split('-')[1] || (S.done && M.b ? 0 : 1);
    return at ? form(Math.min(at, last())) : results();
  },
  courses: () => `<section class="page"><h1>Look up a course</h1><input id="q" class="bigq" type="search" data-q value="${h(UI.q)}" placeholder="Course ID or name, such as GS F232" aria-label="Course ID or name" autocomplete="off"><div id="list" class="stackv">${found()}</div></section>`,
  info
};
/* ---------- the questions, one small step at a time ---------- */
const STEPS = ['You', 'Progress', 'Priorities', 'Future', 'Project'], last = () => (canProject() ? 5 : 4);
const BODY = {
  1: () => `<div id="sem">${semBlock()}</div><div class="stackv"><label>Your branch<input id="f-code" data-f="code" value="${h(S.code)}" placeholder="A4, B4A7 or your BITS ID" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="cdc">${cdcBox()}</div></div>`,
  2: () => `<label>Your CGPA<input id="f-cgpa" data-f="cgpa" value="${h(S.cgpa)}" inputmode="decimal" placeholder="Out of 10" autocomplete="off"></label><div id="credits">${creditBox()}</div>`,
  3: () => `<div class="stackv" role="group" aria-labelledby="gl"><span class="lab" id="gl">What matters most?</span><div class="chips" id="goals">${goalChips()}</div></div><div class="stackv"><span class="lab">Fill in what you like <small>optional</small></span><div class="blanks">${blank('want', 'I want to learn', 'coding, finance')}${blank('avoid', 'I want to avoid', 'essays, exams')}${blank('strong', 'I am good at', 'maths, writing')}</div><div id="want" aria-live="polite">${wantNote()}</div></div><div id="fit">${marks() ? fitBlock() : ''}</div>`,
  4: () => `${marks() ? '' : `<div id="fit">${fitBlock()}</div>`}<div id="study" class="ask">${studyBlock()}</div>`,
  5: () => `<div id="project">${projectBlock()}</div>`
};
/** What is missing in one step, in plain words, or ''. */
const missing = n => ({
  1: () => (!M.b ? 'Enter your branch code, such as A4 or A7.' : ''),
  2: () => (+S.cgpa > 0 && +S.cgpa <= 10 ? '' : 'Enter your CGPA, up to 10.'),
  3: () => (marks() && !S.good.length ? 'Pick at least one thing you score well in.' : ''),
  4: () => (!marks() && !E.careerTopics(S.career).main.length ? 'Pick a career path, or name a field such as finance or robotics.' : S.plan && !E.studyTopics(S.plan, S.field).main.length ? 'Pick the field you want to study further, or type a subject such as robotics.' : ''),
  5: () => (canProject() && S.proj !== 'no' && S.topicBy === 'own' && !S.topic.trim() ? 'Type your project topic, or choose “Find one for me”.' : '')
}[n]());
const firstGap = () => [1, 2, 3, 4, 5].slice(0, last()).find(missing);
function form(n) {
  const gap = firstGap() || 9;
  return `<section class="page"><form id="home" class="ask" data-step="${n}"><nav class="steps5" aria-label="Steps">${STEPS.slice(0, last()).map((t, i) => (i + 1 <= gap || i < n ? `<a href="#find-${i + 1}" class="${i + 1 < n ? 'past' : ''}" ${i + 1 === n ? 'aria-current="step"' : ''}>${t}</a>` : `<span>${t}</span>`)).join('')}</nav>
${BODY[n]()}<div id="msg" role="alert"></div><div class="bar">${n > 1 ? `<a class="back" href="#find-${n - 1}">Back</a>` : ''}<button class="pri big">${n === last() ? 'Show my electives' : 'Next'}</button></div></form></section>`;
}
function results() {
    const ps = picks(), cs = ps.map(x => x.c), k = E.scoreCombo(cs, M.scored, M.p, M.base), n = k.units + E.LIMIT - M.cap, drop = UI.drop ? ' in' : ''; UI.drop = false;
    // Why the list is as short as it is, shown only once the student starts turning through it.
    const whyFew = (t, list) => {
      const a = db.courses.filter(c => M.type(c) === t && !S.taken.includes(c.no)), clash = a.filter(c => !E.fits(M.base, c).ok).length, pre = a.filter(c => E.fits(M.base, c).ok && M.pre(c).state === 'missing').length, rest = a.length - clash - pre - list.length;
      const bits = [clash && `${clash} clash${clash > 1 ? '' : 'es'} with your CDCs`, pre && `${pre} need${pre > 1 ? '' : 's'} a course you have not done`, rest > 0 && `${rest} clash${rest > 1 ? '' : 'es'} with your other picks`].filter(Boolean);
      return bits.length ? `<small class="few">${a.length} ${t}s run in ${S.sem}. ${bits.join(', ')}.</small>` : '';
    };
    const card = ({ t, c, list, i }) => {
      const s = M.scored.get(c.no), at = list.indexOf(c) + 1;
      if (c.project) return `<article class="pick PROJ${drop}" style="--i:${i}"><b>Project, counts as ${t === 'DEL' ? 'a DEL' : 'an OPEL'}</b><h2>${h(c.title)}</h2><p>${h(id(c))}, with ${c.project.named ? 'Prof. ' + h(c.project.profs[0]) : `a ${h(db.projects.depts[c.dept].name)} professor`}. ${c.project.chosen ? 'Your own topic' : h(s.why.find(w => ['explore', 'career', 'study', 'want', 'strength'].includes(w.f))?.t || (t === 'DEL' ? 'In your own department' : 'Outside your department'))}.</p><p class="pre">3 credits. No midsem or compre. ${hoursOf(c) ? h(hoursOf(c)[0].toUpperCase() + hoursOf(c).slice(1)) + ' hours a week.' : ''}<br>The professor must agree first.${['ms', 'phd'].includes(S.plan) ? `<br>Research work like this also helps ${PLAN_AS[S.plan]} application.` : ''}</p><div class="row"><button data-a="open" data-v="${h(c.no)}">Get this project</button>${c.project.chosen ? '<a class="btn" href="#find-5">Change topic</a>' : `<button data-a="pnext" data-v="${i}">Another area</button>`}</div></article>`;
      return `<article class="pick ${t}${drop}" style="--i:${i}"><b>${t}</b><h2>${h(c.title)}</h2><p>${h(c.no)}. ${h(s.why[0]?.t || (list.length < 2 ? `The only ${t} that fits with the rest` : marks() && c.past?.g ? `The average student got ${/^A/.test(c.past.g) ? 'an' : 'a'} ${c.past.g}` : 'Fits your timetable'))}.</p><p class="pre">${c.U} units<br>${h(preLine(c))}<br>${runs(c)}${dayLines(c).map(l => '<br>' + h(l)).join('')}</p><div class="row"><button data-a="open" data-v="${h(c.no)}">Details</button>${list.length < 2 ? '' : UI.turned[i] ? `<span class="pg"><button data-a="turn" data-t="${i}" data-v="-1" aria-label="Previous ${t}" ${at < 2 ? 'disabled' : ''}>‹</button>${at} of ${list.length}<button data-a="turn" data-t="${i}" data-v="1" aria-label="Next ${t}" ${at >= list.length ? 'disabled' : ''}>›</button></span>` : `<button data-a="turn" data-t="${i}" data-v="1">Change this course</button>`}${UI.turned[i] ? whyFew(t, list) : ''}</div></article>`;
    };
    const jump = (n, t) => `<a href="#find-${n}" title="Change this">${h(t)}</a>`, you = [jump(1, `${M.code} in ${S.sem}`), jump(2, `CGPA ${S.cgpa}`), jump(3, GOALS.find(g => g[0] === S.goal)[1]), ...(marks() ? [] : [jump(4, E.careerTopics(S.career).names[0] || S.career)]), ...(S.plan ? [jump(4, E.studyAs(S.plan, S.field).replace(/^an? /, '').replace(/^./, x => x.toUpperCase()))] : []), ...(canProject() ? [jump(5, { yes: 'With a project', no: 'No project', maybe: 'Project or not' }[S.proj])] : [])].join('');
    const none = `<p class="note">Nothing more fits. Your CDCs${M.added.length ? ' and added courses' : ''} take ${n} of the ${E.LIMIT} units a semester allows${S.proj === 'yes' ? ', which leaves no room for a project' : ''}.</p>`, ungraded = cs.filter(c => !c.past && !c.project).map(c => c.no);
    return `<section class="page wide"><div class="intro"><h1>Your electives</h1><div class="you" role="group" aria-label="Your answers. Tap one to change it">${you}</div></div>${cs.length ? `<div id="chooser" class="stackv">${chooser()}</div>` : ''}${cs.length ? `<div class="picks n${cs.length}">${ps.map(card).join('')}</div>` : none}
<div class="intro"><p>${k.issues.length ? h(k.issues[0]) + '.' : `${n > E.LIMIT ? `${n} units is over the ${E.LIMIT}-unit limit, so drop an added course.` : `${n} of ${E.LIMIT} units, with no clashes.`}`} Uses the <a href="#info">${h(db.semester.replace(' Semester', ' semester').toLowerCase())} timetable</a>.${marks() && ungraded.length ? ` Grading is from past semesters and can change. No grading on record for ${h(ungraded.join(', '))}.` : ''}</p></div>
${cs.length && options().length > 1 ? `<details class="fold" id="cmp" ${UI.cmp ? 'open' : ''}><summary>Compare with another option</summary><section id="arena" class="versus">${UI.cmp ? arena() : ''}</section></details>` : ''}
<details class="fold" id="myweek"><summary>See my week</summary>${k.timetable.ok ? week(k.timetable.picks) : ''}</details>${M.plan ? `<details class="fold"><summary>See my credits left</summary>${degree()}</details>` : ''}</section>`;
}
function found() {
  const q = UI.q.trim().toLowerCase().replace(/^([a-z]{2,5})\s*(f\d*)$/, '$1 $2'); if (q.length < 2) {
    if (!S.done || !M.b) return '<p class="note">Answer a few questions and your suggested HUELs, OPELs and DELs show up here.</p><div class="row mid"><a class="btn" href="#find-1">Find my electives</a></div>';
    const on = new Set(picks().map(x => x.c.no)), g = c => GRADES[c.past?.g] ?? -1, by = (x, y) => g(y) - g(x) || (x.past?.up ?? 999) - (y.past?.up ?? 999) || M.scored.get(y.no).score - M.scored.get(x.no).score;
    return `<div class="stackv"><h2>Suggested for you</h2><small>${h(M.code)} in ${S.sem}. The courses that suit you best and fit your timetable, highest past grade first. A high past grade does not mean a course is easy.</small></div>` + ['HUEL', 'OPEL', 'DEL'].map(t => {
      const l = M.by[t].slice(0, Math.max(10, UI.sug[t] || 0)).sort(by), n = UI.sug[t] || 5; if (!l.length) return '';
      return `<h3 class="ty ${t}">${t}s</h3>` + l.slice(0, n).map(c => `<button class="hit sug ${t}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}, suits you ${M.scored.get(c.no).score}/100${on.has(c.no) ? ', in your electives' : ''}</small><em>${h(c.past?.g || '–')}<small>${c.past?.g ? 'average' : 'no record'}</small></em></button>`).join('') + (l.length > n || M.by[t].length > l.length ? `<div><button data-a="moreSug" data-v="${t}">Show more ${t}s</button></div>` : '');
    }).join('') + `<small>Grades are from <a href="${h(db.curve.url)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>, the latest semester on record.</small>`;
  }
  const a = db.courses.filter(c => (c.no + ' ' + c.title).toLowerCase().includes(q) && !(c.same && !c.no.toLowerCase().startsWith(q)));
  return a.slice(0, UI.n).map(c => `<button class="hit ${M.type(c) || 'CORE'}" data-a="open" data-v="${h(c.no)}"><b>${h(c.title)}</b><small>${h(c.no)}${M.type(c) ? ', ' + M.type(c) : ''}</small></button>`).join('') + (a.length > UI.n ? '<div><button data-a="moreHits">Show more</button></div>' : '') + db.other.only.filter(([n, t]) => (n + ' ' + t).toLowerCase().includes(q)).slice(0, UI.n).map(([n, t]) => `<div class="hit CORE"><b>${h(t)}</b><small>${h(n)}. ${E.isOdd(S.sem) ? 'Even' : 'Odd'} semesters only</small></div>`).join('') || '<p class="note">No course found with that ID or name.</p>';
}
/** Everything needed to get a project: who to ask, what to write, and the rules. */
function mail(c, prof) {
  const goal = marks() ? '' : ` I want to work in ${E.low(E.careerTopics(S.career).names[0] || S.career)}, and this area is close to that.`, study = ['ms', 'phd'].includes(S.plan) ? ` I also plan to apply for ${E.studyAs(S.plan, S.field)}.` : '';
  return `Subject: Request for a study project (${id(c)}) next semester\n\nDear Prof. ${prof || '[name]'},\n\nI am a ${S.sem[0] === '3' ? 'third' : 'second'}-year ${M.b.name} student with a CGPA of ${S.cgpa}. I would like to do a study project with you next semester on ${c.title.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}.${goal}${study}\n\nI read [one paper or project of theirs] and was interested in [what caught your attention]. I can give it steady time every week.\n\nCould I meet you for ten minutes this week to discuss it?\n\nRegards,\n[Your name]\n[BITS ID]`;
}
function openProject(c) {
  const d = db.projects.depts[c.dept], a = c.project, s = M.scored.get(c.no), L = (u, t) => `<a href="${h(u)}" target="_blank" rel="noopener">${t}</a>`;
  sheet.innerHTML = `<div class="sheet"><button class="x" data-a="close" aria-label="Close">×</button><div class="stackv"><p><span class="ty ${c.type}">${c.type}</span> ${h(id(c))}, 3 units</p><h1>${h(c.title)}</h1><p>A study project with a ${h(d.name)} professor, in place of a class. No midsem or compre. You are judged on your work, reports and presentations.</p></div>
${s.why.filter(w => w.f !== 'workload').length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.filter(w => w.f !== 'workload').map(w => `<li>${h(w.t)}</li>`).join('')}</ul></section>` : ''}
<section><h2>Who to ask</h2>${a.named ? `<p>Prof. ${h(a.profs[0])}, as you entered. Ask whether they are taking students and whether the topic suits them.</p>` : a.profs.length ? `<p>These professors list work in ${a.chosen ? h(a.area.toLowerCase().includes('(') ? a.area : E.low(a.area)) + ', the closest area to your topic' : 'this area'}:</p><ul class="why">${a.profs.map(n => `<li>Prof. ${h(n)}</li>`).join('')}</ul><p>From the ${L(db.projects.faculty, 'department’s list')}. Newer professors may be missing.</p>` : `<p>${a.chosen ? `Look for a professor close to your topic in the ${d.url ? L(d.url, h(d.name) + ' department') : h(d.name) + ' department'}.` : `The ${L(d.url, h(d.name) + ' department')} works in this area.`} Its faculty pages show who does what.</p>`}</section>
<section><h2>What to write</h2><pre class="mail" id="mail">${h(mail(c, a.profs[0]))}</pre><div><button class="pri" data-a="mail" data-v="${h(c.no)}">Copy email</button></div><p>Fill in the brackets. Professors reply more often to someone who has read their work.</p></section>
<section><h2>How to get it</h2><ul class="why"><li>Email two or three professors now. Places fill first come, first served in many departments.</li><li>Once one agrees, apply for ${h(id(c))} on the ERP.</li><li>Also register for it as a course, or it will not count.</li></ul></section>
<section><h2>Before you decide</h2><ul class="why">${a.chosen ? '<li>Agree the exact topic with your professor. They may narrow it or change it.</li>' : ''}${d.hours ? `<li>Expect ${h(d.hours)} hours a week, by the student guide.</li>` : ''}<li>It is not an automatic A. Your professor grades your work.</li><li>One project a semester until final year, and only one study project in your degree.</li><li>Projects run in both semesters, so you can also do one in ${nextSem(1)}.</li><li>Up to 3 projects count as DELs, and 5 in all.</li></ul><p>Sources: ${L(db.projects.rules, 'ARCD questions')} and the ${L(db.projects.guide, 'Students’ Academic Cell guide, 2023')}.</p></section></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
/** What the course is: a short intro first, and what it covers behind a tap. */
let about = null;
function aboutBlock(c) {
  const a = about?.courses[c.no]; if (!a) return about === null ? '<p class="lead">Loading…</p>' : '<p class="note">The course details did not load. Check your connection and open the course again.</p>';
  const [intro, topics, extra] = a, src = `<a href="${h(about.source.url)}" target="_blank" rel="noopener">${h(about.source.title)}</a>`, k = {}; for (const x of c.sections) k[x.kind] ??= x.slots.length;
  const week = Object.entries(k).map(([a, n]) => `${n} ${{ L: 'lecture', T: 'tutorial', P: 'lab' }[a]} hour${n > 1 ? 's' : ''}`).join(', ');
  return `<h2>What it is</h2><p class="lead">${h(intro)}</p><p>${h(extra)}</p>${topics.length ? `<details class="fold"><summary>See what it covers</summary><ul class="cover">${topics.map(x => `<li>${h(x)}</li>`).join('')}</ul>${week ? `<p>Each week: ${week}.</p>` : ''}<small>Topics are from the ${src}, in our words. Your professor's handout decides what is taught and how it is graded.</small></details>` : `<small>The ${src} has no usable description of this course, so this is judged from its title. Ask the professor for the handout.</small>`}`;
}
/** The marks behind every grade, semester by semester: The Curve's own page, opened inside ours. It loads only when it comes into view. */
function curveFrame(c, open) {
  const id = [c.no, c.same].find(n => n && about?.courses[n]?.[3]); if (!about) return '';
  if (!id) return c.past || open === null ? '' : `<p>${h(db.curve.title)} has no page for this course yet, so we have no past grades to show.</p>`;
  const u = `${db.curve.url}/course/${id.replace(' ', '-')}`;
  return `<details class="fold marks" ${open ? 'open' : ''}><summary>Marks for every grade, by semester</summary><iframe src="${h(u)}" title="Grade boundaries of ${h(c.title)} on The Curve" loading="lazy" referrerpolicy="no-referrer"></iframe><small>This is <a href="${h(u)}" target="_blank" rel="noopener">${h(db.curve.title)}</a>, a student-made site, shown live. If it stays blank, open the link.</small></details>`;
}
async function loadAbout() { if (about) return; try { const r = await fetch($('link[data-about]').href); if (!r.ok) throw 0; about = await r.json(); } catch { about = undefined; } if (sheet.open && openNo && $('#about')) { const c = byNo(openNo); $('#about').innerHTML = aboutBlock(c); if (about) $('#marks').innerHTML = curveFrame(c, !c.past && !M.curves(openNo).length); } if (!about) about = null; }
function openCourse(no) {
  const c = byNo(no); if (c.project) return openProject(c); openNo = no; const t = M.type(c), s = M.scored.get(no), rs = M.curves(no), fit = M.b && t ? E.fits(M.base, c) : null;
  sheet.innerHTML = `<div class="sheet"><button class="x" data-a="close" aria-label="Close">×</button><div class="stackv"><p>${t ? `<span class="ty ${t}">${t}</span> ` : ''}${h(no)}, ${c.U} units</p><h1>${h(c.title)}</h1>${fit ? `<p class="note ${fit.ok ? '' : 'no'}">${fit.ok ? 'Fits with your CDCs.' : h(fit.reason) + '.'}</p>` : ''}</div>
<section id="about">${aboutBlock(c)}</section>
${t && S.done && s.why.length ? `<section><h2>Why it suits you</h2><ul class="why">${s.why.map(w => `<li>${h(w.t)}</li>`).join('')}${s.watch.map(w => `<li class="w">${h(w)}</li>`).join('')}</ul></section>` : ''}
${preBlock(c)}
<section><h2>Grades</h2>${rs.length ? gradeBlock(rs, h) : c.past ? pastBlock(c) : ''}<div id="marks">${curveFrame(c, !c.past && !rs.length)}</div><details class="fold"><summary>Add grade data</summary>${gradeForm()}</details></section>
<section><h2>Classes and exams</h2><ul class="secs">${c.sections.map(x => `<li><b>${h(x.id)}</b> ${h(hours(x))}<small>${h(x.instructor)}${x.room ? ', room ' + h(x.room) : ''}</small></li>`).join('')}</ul><p>${c.both ? `Runs in both semesters, so you can also take it in ${nextSem(1)}.` : S.sem === '3-2' ? 'Runs in even semesters only, so this is likely your last chance before Practice School or a thesis.' : `Runs in ${E.isOdd(S.sem) ? 'odd' : 'even'} semesters only. After ${S.sem}, the next chance is ${nextSem(2)}.`}</p><p>Midsem ${h(c.midsem || 'not listed')}. Compre ${h(c.compre || 'not listed')}.</p>${t && S.done ? `<div><button data-a="tookit" data-v="${h(no)}">I have already taken this</button></div>` : ''}${M.b ? dayLines(c).map(l => `<p>${h(l)}.</p>`).join('') : ''}${c.tags.styles.length ? `<small>Likely assessment, judged from the title: ${c.tags.styles.map(x => STYLES[x].toLowerCase()).join(', ')}.</small>` : ''}</section></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; loadAbout();
}

/* ---------- render and events ---------- */
function render() {
  const r = route(), f = document.activeElement?.id;
  document.body.dataset.page = r; $('#nav').innerHTML = [['find', 'Electives'], ['courses', 'Courses']].map(([k, t]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  view.innerHTML = V[r](); const el = f && document.getElementById(f); if (el) { el.focus({ preventScroll: true }); if (el.matches('input') && el.type !== 'search') el.setSelectionRange(el.value.length, el.value.length); }
}
const redo = fn => { fn(); model(); save(); render(); };
let tt; const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 3000); };
const setBase = fn => redo(() => { S.base = fn(M.cdc.map(c => c.no)); S.slots = null; });
const reset = () => { S.slots = null; UI.rival = null; UI.turned = {}; };
/** Puts one more course beside the CDCs, if its classes and exams allow it. */
function addCourse(v) {
  const c = byNo(v) || bare(v), fit = E.fits(M.base, c), n = M.base.reduce((a, x) => a + (x.U || 0), 0) + (c.U || 0);
  UI.amsg = !fit.ok ? `${c.title} cannot be added. ${fit.reason}.` : n > M.cap ? `${c.title} would take you to ${n + E.LIMIT - M.cap} units. The limit is ${E.LIMIT}.` : '';
  if (UI.amsg) return put('#cdc', cdcBox());
  UI.adding = false; UI.aq = ''; redo(() => { S.added = [...S.added, v]; reset(); });
}
/** The odd semester's courses load the first time they are needed. */
async function needOdd() { if (odd) return true; try { const r = await fetch($('link[data-odd]').href); if (!r.ok) throw 0; odd = { ...all, ...(await r.json()) }; return true; } catch { toast('The odd-semester courses did not load. Check your connection'); return false; } }
const A = {
  open: openCourse, close: () => sheet.close(), edit: () => { UI.edit = !UI.edit; $('#cdc').innerHTML = cdcBox(); },
  sem: async v => { if (E.isOdd(v) && !(await needOdd())) return; redo(() => { S.sem = v; S.base = null; S.added = []; S.did = null; UI.amsg = ''; UI.adding = false; reset(); }); },
  drop: v => setBase(a => a.filter(x => x !== v)), swap: v => setBase(a => [...a, v]), reset: () => redo(() => { S.base = null; S.slots = null; }),
  adding: () => { UI.adding = true; UI.amsg = ''; put('#cdc', cdcBox()); $('#f-add').focus(); }, add: addCourse, unadd: v => redo(() => { S.added = S.added.filter(x => x !== v); reset(); }),
  did: (v, el) => redo(() => { const k = el.dataset.k, d = did(); S.did = { ...d, [k]: Math.max(0, d[k] + +v) }; reset(); }),
  tookit: v => { sheet.close(); redo(() => { S.taken = [...S.taken, v]; reset(); }); toast('Hidden from your picks'); }, untake: () => redo(() => { S.taken = []; reset(); }),
  topicBy: v => redo(() => { S.topicBy = v; S.pin = ''; reset(); }), pin: v => redo(() => { S.pin = v; reset(); }),
  proj: v => redo(() => { S.proj = v; reset(); }),
  option: v => { const m = typeof v === 'object' ? v : options()[+v]; if (!m) return; const from = $('.chooser').getBoundingClientRect().top; redo(() => { S.slots = m.slots; S.mix = m.key; UI.rival = null; UI.turned = {}; UI.drop = true; UI.opts = false; UI.cmp = false; }); const to = $('.chooser').getBoundingClientRect().top; if (from >= 0) scrollBy(0, to - from); else $('.chooser').scrollIntoView({ block: 'start' }); },
  rival: v => { UI.edit = null; UI.rival = v; UI.rslots = null; UI.pickRival = false; put('#arena', arena()); }, pickRival: () => { UI.pickRival = !UI.pickRival; UI.optN = 8; put('#arena', arena()); }, moreRivals: () => { UI.optN += 12; put('#arena', arena()); },
  whyAll: () => { UI.why = UI.why.length === 5 ? [] : [0, 1, 2, 3, 4]; put('#arena', arena()); },
  useRival: () => A.option({ key: UI.rslots.key, slots: UI.rslots.slots }),
  cturn: (v, el) => { const { k, t } = el.dataset, x = choicesFor(swapSlots(k))[+t]; setSlot(k, t, x.list[(x.list.indexOf(x.c) + +v + x.list.length) % x.list.length].no, `[data-a=cturn][data-k=${k}][data-t="${t}"][data-v="${v}"]`); },
  swap: (v, el) => { UI.edit = { k: el.dataset.k, i: +el.dataset.t, q: '', at: -1, n: 8 }; put('#arena', arena()); $('#f-swap').focus({ preventScroll: true }); const y = $('.cs').getBoundingClientRect().top; if (y > innerHeight * .3 || y < 90) scrollBy({ top: y - 130, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  swapTo: v => { const { k, i } = UI.edit; setSlot(k, i, v, `[data-a=swap][data-k=${k}][data-t="${i}"]`); }, swapMore: () => { UI.edit.n += 20; drawSwaps(); },
  options: () => { UI.opts = !UI.opts; UI.optN = 8; put('#chooser', chooser()); }, moreOpts: () => { UI.optN += 12; put('#chooser', chooser()); },
  goal: v => redo(() => { S.goal = v; S.slots = null; }), good: v => redo(() => { S.good = S.good.includes(v) ? S.good.filter(x => x !== v) : [...S.good, v]; S.slots = null; }),
  career: v => redo(() => { S.career = v; S.slots = null; }), more: () => { UI.more = true; put('#fit', fitBlock()); },
  plan: v => redo(() => { if ((v === 'mba') !== (S.plan === 'mba')) S.field = ''; S.plan = v; S.slots = null; }), field: v => redo(() => { S.field = v; S.slots = null; }), moref: () => { UI.moref = true; put('#study', studyBlock()); },
  turn: (v, el) => { const i = +el.dataset.t, x = picks()[i], n = x.list[x.list.indexOf(x.c) + +v]; if (n) { UI.turned[i] = true; S.slots = S.slots.map((s, k) => (k === i ? { ...s, no: n.no } : s)); const was = $('#myweek')?.open; save(); render(); if (was) $('#myweek').open = true; } },
  pnext: v => { const x = S.slots[+v], a = M.proj.filter(c => c.type === x.t), i = a.findIndex(c => c.no === x.no); S.slots = S.slots.map((s, k) => (k === +v ? { ...s, no: a[(i + 1) % a.length].no } : s)); save(); render(); },
  mail: async v => { const c = byNo(v); try { await navigator.clipboard.writeText(mail(c, c.project.profs[0])); toast('Email copied'); } catch { toast('Your browser blocked copying'); } },
  moreSug: v => { UI.sug[v] = (UI.sug[v] || 5) + 10; $('#list').innerHTML = found(); },
  moreHits: () => { UI.n += 5; $('#list').innerHTML = found(); },
  gdel: v => { redo(() => { S.book = S.book.filter((_, i) => i !== +v); }); openCourse(openNo); },
  theme: () => { const e = document.documentElement, t = e.dataset.theme === 'light' ? 'dark' : 'light'; e.dataset.theme = t; try { localStorage.setItem('electiveiq.theme', t); } catch { /* not saved */ } },
  import: () => { const r = parseAny($('#imp').value), n = applyImport(r.courses); if (!n) { $('#impmsg').innerHTML = `<p class="note no">Nothing loaded. ${h(r.errors[0] || 'No line matched a known course')}.</p>`; return; } redo(() => { S.imported = r.courses; S.slots = null; }); toast(`${n} course${n > 1 ? 's' : ''} updated`); },
  unimport: () => { S.imported = null; S.slots = null; save(); location.reload(); }
};
/** Replaces slots, faculty and exam dates of courses we know. Returns how many changed. */
function applyImport(list) { let n = 0; const into = E.isOdd(S.sem) ? odd : all; for (const c of list || []) { const i = into.courses.findIndex(x => x.no === c.no); if (i >= 0) { const o = into.courses[i]; into.courses[i] = { ...o, sections: c.sections, midsem: c.midsem, compre: c.compre }; n++; } } return n; }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && (db || b.dataset.a === 'theme')) A[b.dataset.a]?.(b.dataset.v, b); else if (e.target === sheet) sheet.close(); });
// typing over a course name: the list keeps the keyboard open, and closes when you leave it
document.addEventListener('mousedown', e => { if (e.target.closest('#swaps')) e.preventDefault(); });
document.addEventListener('click', e => { if (UI.edit && e.target.isConnected && !e.target.closest('.cs, [data-a=swap]')) closeSwap(); });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'f-swap') return; const n = document.querySelectorAll('#swaps [role=option]').length;
  if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeSwap(true); }
  else if (e.key === 'Enter') { e.preventDefault(); const b = $('#sw' + UI.edit.at); if (b) A.swapTo(b.dataset.v); }
  else if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); UI.edit.at = (UI.edit.at + (e.key === 'ArrowDown' ? 1 : UI.edit.at < 0 ? 0 : -1) + n) % n; drawSwaps(); }
});
document.addEventListener('input', e => {
  if (!db) return;
  const el = e.target, d = el.dataset; if (d.f) put('#msg', '');
  if (d.f) { S[d.f] = el.value; const words = ['want', 'avoid', 'strong'].includes(d.f); if (d.f === 'explore') S.pin = ''; if (words && d.f !== 'strong') S.goal = E.readBlanks(d.f === 'want' ? S.want : '', d.f === 'avoid' ? S.avoid : '').goal || S.goal; if (d.f === 'code') { S.base = null; S.added = []; UI.edit = false; UI.adding = false; UI.amsg = ''; } S.slots = null; model(); save(); 
    if (d.f === 'code') { put('#project', projectBlock()); put('#cdc', cdcBox()); put('#credits', creditBox()); }
    if (d.f === 'topic') put('#f-topicDept', deptPick());
    if (['topic', 'topicDept', 'topicProf', 'explore'].includes(d.f)) put('#topic', topicNote());
    if (words) { put('#goals', goalChips()); put('#want', wantNote()); put('#fit', marks() ? fitBlock() : ''); }
    if (d.f === 'career' || d.f === 'field') for (const b of document.querySelectorAll(`[data-a=${d.f}]`)) b.setAttribute('aria-pressed', b.dataset.v === el.value.trim());
  }
  else if ('add' in d) { UI.aq = el.value; put('#addlist', addList()); }
  else if ('swap' in d) { UI.edit.q = el.value; UI.edit.n = 8; UI.edit.at = el.value.trim() ? 0 : -1; drawSwaps(); $('#swaps').scrollTop = 0; }
  else if ('q' in d) { UI.q = el.value; UI.n = 5; $('#list').innerHTML = found(); }
  else if (d.calc) { const r = M.curves(openNo)[+d.calc], v = el.value.trim(); $('#gc' + d.calc).innerHTML = calc(r, h, v); $('#cv' + d.calc).innerHTML = curve(r, h, v !== '' && +v >= 0 && +v <= r.max ? +v : null); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (!db) return;
  if (e.target.id === 'home') {
    const n = +e.target.dataset.step, m = missing(n); if (m) { $('#msg').innerHTML = `<p class="note no">${m}</p>`; return; }
    if (n < last()) return go(`find-${n + 1}`);
    const gap = firstGap(); if (gap) { go(`find-${gap}`); return; }
    UI.turned = {}; UI.rival = null; S.done = true; S.slots = null; model(); save(); go('find');
  }
  if (e.target.id === 'gform') {
    const n = id => { const v = $(id).value.trim(); return v === '' ? null : +v; };
    const r = { no: openNo, sem: $('#g-sem').value.trim(), avg: n('#g-avg') ?? NaN, max: n('#g-max'), cuts: Object.fromEntries(CUTS.map((g, i) => [g, n(`#g-c${i}x`)]).filter(x => x[1] != null)), source: $('#g-src').value.trim() }, bad = problem(r);
    if (bad) { $('#gmsg').innerHTML = `<p class="note no">${h(bad)}.</p>`; return; }
    redo(() => { S.book = [...S.book, r]; }); openCourse(openNo); toast('Grade data added');
  }
});
document.addEventListener('toggle', e => { const w = e.target.dataset?.why; if (w != null) { UI.why = e.target.open ? [...new Set([...UI.why, +w])] : UI.why.filter(x => x !== +w); return; } if (e.target.id === 'cmp' && e.target.open !== UI.cmp) { UI.cmp = e.target.open; put('#arena', UI.cmp ? arena() : ''); } }, true);
addEventListener('hashchange', () => { if (!db) { document.documentElement.className = 'wait'; return; } if (location.hash === '#main-start') return; if (sheet.open) sheet.close(); render(); scrollTo(0, 0); });
async function start() {
  // The start page is already on screen (index.html).
  try { const r = await fetch($('link[rel=preload][as=fetch]').href); if (!r.ok) throw new Error(r.status); all = await r.json(); }
  catch { document.documentElement.className = ''; view.innerHTML = '<section class="page"><h1>The course data did not load</h1><p>Check your connection and reload the page.</p></section>'; return; }
  if (!E.SEMS.includes(S.sem)) S.sem = '2-2';
  if (E.isOdd(S.sem) && !(await needOdd())) S.sem = '2-2';
  applyImport(S.imported); model(); render(); document.documentElement.className = '';
  try { book = (await (await fetch('data/grading.json', { cache: 'no-cache' })).json()).records; if (book.length) { model(); if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) render(); } } catch { /* grades are optional */ }
}
start();
