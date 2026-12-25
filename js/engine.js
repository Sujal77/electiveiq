// ElectiveIQ recommendation engine. Pure functions on structured data: no AI, no network, no DOM.
import { curveScore, pastScore } from './grading.js';
import { CAREERS, FIELDS, MBA_FIELDS, PLAN_AS, WANTS, LEXICON, PRIORITIES, GRADES, TOPICS, SKILLS, STYLES, FACTORS } from './taxonomy.js';

export const MIN_REPORTS = 5; // below this, student reports are shown but never affect a score
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const avg = a => a.reduce((s, x) => s + x, 0) / a.length;

/* ---------- reading the profile ---------- */
export function topicsFromText(text) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9-]+/g, ' ') + ' ';
  return Object.keys(LEXICON).filter(k => LEXICON[k].some(w => t.includes(w.startsWith(' ') || w.length <= 3 ? w : ' ' + w)));
}
/** A goal in the student's words -> {names, main, also}. Understands the listed entries and any topic words. */
function pathTopics(text, list) {
  const raw = String(text || '').trim().toLowerCase(), t = ' ' + raw.replace(/[^a-z0-9/-]+/g, ' ') + ' ', exact = list.find(c => c.name.toLowerCase() === raw);
  const hit = exact ? [exact] : list.filter(c => c.words.some(w => t.includes(w.startsWith(' ') ? w : ' ' + w)));
  const main = [...new Set([...hit.flatMap(c => c.main), ...(exact ? [] : topicsFromText(text))])];
  return { names: hit.map(c => c.name), main, also: [...new Set(hit.flatMap(c => c.also))].filter(x => !main.includes(x)) };
}
export const careerTopics = text => pathTopics(text, CAREERS);
/** Further studies: plan is 'ms', 'phd' or 'mba'. */
export const studyTopics = (plan, field) => (plan ? pathTopics(field, plan === 'mba' ? MBA_FIELDS : FIELDS) : { names: [], main: [], also: [] });
export const low = s => s.replace(/^[A-Z](?![A-Z])/, x => x.toLowerCase());
/** "a masters in robotics" */
export const studyAs = (plan, field) => `${PLAN_AS[plan]} in ${low(studyTopics(plan, field).names.find(n => n.toLowerCase() === String(field).trim().toLowerCase()) || String(field).trim())}`;
const NOT = /\b(no|not|avoid|hate|dislike|less|fewer|without|don'?t|never|bad at|weak|skip)\b/;
/** "What matters most?" as typed -> {goal, like, avoid}, each of like and avoid holding topics, skills and styles. */
export function readWant(text) {
  const out = { goal: null, like: { topics: [], skills: [], styles: [] }, avoid: { topics: [], skills: [], styles: [] } }, has = (t, ws) => ws.some(w => t.includes(' ' + w));
  const whole = ' ' + String(text || '').toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() + ' ';
  out.goal = Object.keys(WANTS.goals).find(g => has(whole.replace(/[^a-z' -]+/g, ' '), WANTS.goals[g])) || null;
  for (const part of whole.split(/[,;.\n]|\bbut\b|\bwith\b/)) {
    let not = false;
    part.split(/\band\b|&/).forEach((bit, i) => { // "no coding and exams" is one refusal; "no exams and learn AI" is not
      const t = ' ' + bit.replace(/[^a-z' -]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
      not = NOT.test(t) || (i > 0 && not && t.trim().split(' ').length < 2);
      const side = out[not ? 'avoid' : 'like'];
      side.topics.push(...topicsFromText(t));
      for (const k of ['skills', 'styles']) side[k].push(...Object.keys(WANTS[k]).filter(x => has(t, WANTS[k][x])));
    });
  }
  for (const s of ['like', 'avoid']) for (const k in out[s]) out[s][k] = [...new Set(out[s][k])];
  return out;
}
/** The readable names of one side of readWant. */
export const wantNames = side => [...new Set([...side.topics.map(t => TOPICS[t]), ...side.skills.map(t => SKILLS[t]), ...side.styles.map(t => STYLES[t])].map(low))].filter((x, _, a) => !(x === 'essays and papers' && a.includes('writing')) && !(x === 'software' && a.includes('coding')));
/** How a CGPA shifts the workload that suits a student: down when there is ground to make up, up when there is room. */
export const cgpaShift = g => (+g > 0 && +g <= 10 ? clamp((+g - 7.5) * .07, -.18, .12) : 0);
export function gradeSkill(code) {
  const [dept = '', num = ''] = String(code).toUpperCase().trim().split(/\s+/);
  if (dept === 'CS') return ['F214', 'F222'].includes(num) ? 'quant' : 'coding';
  if (['GS', 'HSS'].includes(dept)) return /F24[14]|F344|F224/.test(num) ? 'writing' : 'reading';
  if (dept === 'BITS') return num === 'F112' ? 'writing' : null;
  if (/^(MATH|PHY|ME|MF|EEE|ECE|INSTR|CE|CHE|ECON|FIN)$/.test(dept)) return 'quant';
  if (/^(BIO|CHEM|PHA|MGTS)$/.test(dept)) return 'reading';
  return null;
}
/** Skill -> how far that skill's grades sit above or below the student's own CGPA, from -1 to 1. */
export function skillEvidence(p) {
  const by = {};
  for (const g of p.grades || []) { const s = gradeSkill(g.code), v = GRADES[g.grade]; if (s && v != null) (by[s] ||= []).push(v); }
  const base = +p.cgpa || 7.5, out = {};
  for (const s in by) out[s] = clamp((avg(by[s]) - base) / 3, -1, 1);
  return out;
}

/* ---------- course classification ---------- */
const OPEN_CORE = ['CS', 'ECON', 'MATH']; // other branches' core courses worth taking as open electives
export function electiveType(c, code, db) {
  const b = db.branches[code]; if (!b || c.institute || b.preset.includes(c.no)) return null;
  if (c.humanities) return 'HUEL';
  if (b.depts.some(d => db.dels?.[d]?.includes(c.no))) return 'DEL'; // another department's course on this branch's official list
  if (c.own && !b.depts.includes(c.dept)) return null; // written for one department's students
  if (c.core && !(OPEN_CORE.includes(c.dept) && !b.depts.includes(c.dept))) return null;
  // One class can be listed under several codes: keep the student's own, or the main one.
  if (c.same && !(b.depts[0] === c.dept)) return null;
  if (db.courses.some(x => x.same === c.no && b.depts[0] === x.dept)) return null;
  return b.depts.includes(c.dept) ? 'DEL' : 'OPEL';
}
/** "A4", "b4a7" or a full ID such as 2025A7PS0001P. Dual-degree students follow the first code in 2-2. */
export function branchOf(text, db) {
  const m = /^(?:20\d\d)?([AB][0-9A-Z])([AB][0-9A-Z])?(?=PS|TS|\d|$)/.exec(String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, ''));
  return m && db.branches[m[1]] ? m[1] : null;
}
/** Prerequisites judged for one student. state: 'unlisted' | 'none' | 'met' | 'missing'.
 *  before = finished before this semester; now = taken this semester, which only satisfies a "~" (co-requisite). */
export function prereqStatus(c, code, db, now = db.branches[code]?.preset || []) {
  if (!c.prereq) return { state: 'unlisted', needs: [] };
  if (!c.prereq.length) return { state: 'none', needs: [] };
  const b = db.branches[code], widen = a => new Set(a.flatMap(n => [n, ...(db.equal.find(g => g.includes(n)) || [])]));
  // A CDC the student removed counts as finished, except when Economics was only swapped with Management.
  const swapped = n => ['ECON F211', 'MGTS F211'].includes(n) && ['ECON F211', 'MGTS F211'].some(x => now.includes(x));
  const before = widen([...db.first, ...(b?.before || []), ...(b?.preset || []).filter(n => !now.includes(n) && !swapped(n))]), current = widen(now);
  const title = n => db.names[n] || db.courses.find(x => x.no === n)?.title;
  const needs = c.prereq.map(g => {
    const opts = g.map(n => ({ no: n.replace('~', ''), co: n[0] === '~' })), done = opts.find(o => before.has(o.no)), co = opts.find(o => o.co && current.has(o.no));
    const names = [...new Map(opts.map(o => [title(o.no), o.no]).filter(x => x[0]).reverse())].reverse().map(([t, no]) => ({ t, no }));
    return { names, ok: !!(done || co), doing: !done && !co && opts.some(o => current.has(o.no)), co: opts.every(o => o.co) };
  });
  return { state: needs.every(n => n.ok) ? 'met' : 'missing', needs };
}
/** 0 (light) to 1 (heavy), from units, class hours and practicals. Student reports take over once there are enough. */
export function loadOf(c, reports) {
  const r = (reports || []).map(x => +x.workload).filter(Boolean);
  if (r.length >= MIN_REPORTS) return { value: clamp((avg(r) - 1) / 4), basis: 'student', n: r.length };
  const kinds = {}; for (const s of c.sections) kinds[s.kind] ??= s.slots.length;
  const hours = Object.values(kinds).reduce((a, b) => a + b, 0) || c.U;
  return { value: clamp((hours - 1.5) / 6 * .6 + ((c.U || 3) - 1) / 4 * .4), basis: 'estimate', hours };
}
export function gradingOf(reports) {
  const g = (reports || []).map(r => GRADES[r.grade]).filter(x => x != null);
  return { n: g.length, mean: g.length ? avg(g) : null, usable: g.length >= MIN_REPORTS };
}

/* ---------- scoring one course ---------- */
const overlap = (want, topics, also = []) => {
  if (!want.length && !also.length) return null;
  const hits = topics.map((t, i) => (want.includes(t) || also.includes(t) ? (want.includes(t) ? 1 : .7) * (i === 0 ? 1 : i === 1 ? .8 : .6) : 0));
  const best = Math.max(...hits), rest = hits.reduce((a, b) => a + b, 0) - best;
  return clamp(.08 + .72 * best + .25 * rest);
};
export function scoreCourse(c, p, reports, curves) {
  const f = {}, why = [], watch = [], name = (o, ks) => { const a = ks.map(k => (o[k] === 'AI' ? 'AI' : o[k].toLowerCase())); return a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1); };
  const { topics, skills, styles } = c.tags;

  f.interest = overlap(p.interests || [], topics);
  const ti = topics.filter(t => (p.interests || []).includes(t));
  if (ti.length) why.push({ f: 'interest', t: `Matches your interest in ${name(TOPICS, ti)}` });

  const research = topicsFromText(p.sop), career = careerTopics(p.career);
  f.research = overlap(research, topics); f.career = overlap(career.main, topics, career.also);
  const tr = topics.filter(t => research.includes(t)), tc = topics.filter(t => career.main.includes(t)), ta = topics.filter(t => career.also.includes(t)), path = career.names[0] ? low(career.names[0]) : 'your career goal';
  if (tr.length) why.push({ f: 'research', t: `Connects to your research plan through ${name(TOPICS, tr)}` });
  if (tc.length) why.push({ f: 'career', t: `Builds ${name(TOPICS, tc)} for ${path}` }); else if (ta.length) why.push({ f: 'career', t: `${name(TOPICS, ta).replace(/^./, x => x.toUpperCase())} is useful alongside ${path}` });

  if (p.study?.plan) {
    const st = studyTopics(p.study.plan, p.study.field), as = studyAs(p.study.plan, p.study.field), a = topics.filter(t => st.main.includes(t)), b = topics.filter(t => st.also.includes(t));
    f.study = overlap(st.main, topics, st.also);
    if (a.length) why.push({ f: 'study', t: `Builds ${name(TOPICS, a)} for ${as}` }); else if (b.length) why.push({ f: 'study', t: `${name(TOPICS, b).replace(/^./, x => x.toUpperCase())} is useful before ${as}` });
  }
  if (p.want) {
    const { like, avoid } = p.want, both = { topics, skills, styles }, got = side => ({ topics: topics.filter(t => side.topics.includes(t)), skills: skills.filter(t => side.skills.includes(t)), styles: styles.filter(t => side.styles.includes(t)) });
    const yes = got(like), no = got(avoid), asked = ['topics', 'skills', 'styles'].filter(k => like[k].length), bad = wantNames(no);
    if (asked.length || Object.values(avoid).some(a => a.length)) {
      const pos = asked.length ? Math.max(...asked.map(k => (k === 'topics' ? overlap(like.topics, both.topics) : yes[k].length ? .85 : .1))) : .85;
      f.want = bad.length ? pos * .2 : pos;
    }
    if (wantNames(yes).length) why.push({ f: 'want', t: `Has what you asked for: ${wantNames(yes).join(', ')}` });
    if (bad.length) watch.push(`Likely to involve ${bad.join(', ')}, which you wanted to avoid`);
  }

  const ev = skillEvidence(p), parts = skills.map(s => ((p.strengths || []).includes(s) ? 1 : 0) - ((p.weaknesses || []).includes(s) ? 1 : 0) + (ev[s] || 0) * .8);
  f.strength = (p.strengths || []).length + (p.weaknesses || []).length + Object.keys(ev).length ? clamp(.5 + .5 * avg(parts)) : null;
  const good = skills.filter(s => (p.strengths || []).includes(s)), bad = skills.filter(s => (p.weaknesses || []).includes(s));
  if (good.length) why.push({ f: 'strength', t: `Leans on ${name(SKILLS, good)}, a strength of yours` });
  else { const e = skills.find(s => (ev[s] || 0) > .15); if (e) why.push({ f: 'strength', t: `Your past grades in ${SKILLS[e].toLowerCase()} courses are above your CGPA` }); }
  if (bad.length) watch.push(`Leans on ${name(SKILLS, bad)}, which you marked as a weakness`);

  const st = styles.filter(s => (p.styles || []).includes(s));
  f.style = (p.styles || []).length ? clamp(.15 + .85 * avg(styles.map(s => ((p.styles).includes(s) ? 1 : 0)))) : null;
  if (st.length) why.push({ f: 'style', t: `Likely to use ${name(STYLES, st)}, a format you prefer` });

  const load = loadOf(c, reports), tol = ({ light: .25, moderate: .5, heavy: .8 })[p.workload] ?? .5;
  const room = clamp(tol + cgpaShift(p.cgpa) - ((p.commitments || 0) * .03), .1, 1);
  const marks = ['cgpa', 'light'].includes(p.priority), level = +(/ F(\d)/.exec(c.no)?.[1] || 2);
  f.workload = marks ? clamp(1 - load.value * 1.3) : clamp(1 - Math.max(0, load.value - room) * 1.8 - Math.max(0, room - load.value) * .25);
  if (marks) { if (load.value < .3) why.push({ f: 'workload', t: `Light: ${load.hours ? load.hours + ' class hours a week' : 'students report a low workload'}` }); }
  else if (f.workload > .85) why.push({ f: 'workload', t: 'Its weekly load keeps the semester balanced' });
  if (load.value > room + .2) watch.push('Heavier than suits a balanced semester for you');

  const g = gradingOf(reports);
  f.grading = curveScore(curves) ?? pastScore(c.past) ?? (g.usable ? clamp((g.mean - 4) / 6) : null);

  if (c.past && !curves?.length) { // say what happened, never a promise
    const { g, up } = c.past, a = x => (x[0] === 'A' ? 'an ' : 'a ') + x;
    if (f.grading >= .56) why.push({ f: 'grading', t: up != null && up <= 0 ? `The average student got an A last time${c.past.n < 2 ? ', though only one semester is on record' : ''}` : g && up != null && up <= 18 ? `Graded kindly: the average student got ${a(g)}, and an A was only ${up}% above the average` : `Graded kindly: the average student got ${a(g)}` });
    else if (marks && f.grading < .42) watch.push(up >= 35 ? `Tougher grading: an A was ${up}% above the class average` : `Tougher grading: the average student got ${a(g)}`);
  }
  const w = { ...(PRIORITIES[p.priority] || PRIORITIES.balanced).w, ...(f.study != null && { study: { skills: 30, balanced: 16, research: 20 }[p.priority] || 8 }), ...(f.want != null && { want: 40 }) };
  let sum = 0, tot = 0, all = 0;
  for (const k in w) { all += w[k]; if (f[k] != null) { sum += w[k] * f[k]; tot += w[k]; } }
  if (marks && f.grading == null) { sum += w.grading * .4; tot += w.grading; } // unknown grading is a small risk, never a plus
  if (/ F4\d\d/.test(c.no) && !c.prereq?.length) watch.unshift('A 400-level course, usually taken later. No prerequisite is listed for it');
  why.sort((a, b) => w[b.f] * (f[b.f] || 0) - w[a.f] * (f[a.f] || 0));
  const early = level > 3 ? (marks ? .14 : .06) : level > 2 && marks ? .05 : 0; // higher levels come later, and are a risk when marks matter most
  return { score: Math.round(100 * clamp((tot ? sum / tot : 0) - early)), factors: f, weights: w, coverage: all ? tot / all : 0, why, watch, load, grading: g };
}

/* ---------- projects with a professor ---------- */
const HOME = { MF: 'ME', INSTR: 'EEE', ECE: 'EEE' };
/** Study projects as course-like objects, best first. In the student's own department they count as a DEL, elsewhere as an OPEL. */
export function projectsFor(code, db, p) {
  const b = db.branches[code]; if (!b || !db.projects) return [];
  const home = HOME[b.depts[0]] || b.depts[0], marks = ['cgpa', 'light'].includes(p.priority);
  return db.projects.areas.map(a => {
    const own = a.dept === home, d = db.projects.depts[a.dept];
    const c = { no: `${own ? b.depts[0] : a.dept} F266:${a.id}`, title: a.title, U: 3, L: 0, dept: a.dept, sections: [], midsem: '', compre: '', prereq: [], tags: { topics: a.topics, skills: a.skills, styles: ['projects', 'writing'] }, project: a, type: own ? 'DEL' : 'OPEL' };
    const s = scoreCourse(c, p, [], []), hours = Math.max(...(d.hours.match(/\d+/g) || [6]).map(Number));
    const match = (marks ? s.factors.strength ?? .5 : Math.max(s.factors.career ?? .1, s.factors.study ?? 0)) + ((s.factors.want ?? .3) - .3) * .5;
    return { c, s, rank: match + (own ? .12 : 0) - Math.max(0, hours - 6) * (marks ? .03 : .01) };
  }).sort((x, y) => y.rank - x.rank);
}

/* ---------- timetable ---------- */
const masks = slots => { const m = [0, 0, 0, 0, 0, 0]; for (const s of slots) m[s.d] |= 1 << s.h; return m; };
const hit = (a, b) => { for (let i = 0; i < 6; i++) if (a[i] & b[i]) return true; return false; };
const add = (a, b) => a.map((x, i) => x | b[i]);
const cache = new WeakMap();
/** Sections that meet at identical times are one choice for clash purposes. */
function choices(c) {
  if (cache.has(c)) return cache.get(c);
  const kinds = {};
  for (const s of c.sections) { const m = masks(s.slots), key = m.join(); ((kinds[s.kind] ||= new Map()).get(key) || kinds[s.kind].set(key, { m, secs: [] }).get(key)).secs.push(s); }
  const out = Object.entries(kinds).map(([kind, map]) => ({ c, kind, opts: [...map.values()] }));
  cache.set(c, out); return out;
}
export function examClashes(courses) {
  const out = [];
  for (const kind of ['midsem', 'compre']) for (let i = 0; i < courses.length; i++) for (let j = i + 1; j < courses.length; j++)
    if (courses[i][kind] && courses[i][kind] === courses[j][kind]) out.push({ kind, a: courses[i].no, b: courses[j].no, when: courses[i][kind] });
  return out;
}
/** Exams of `course` on the same date as another course's, at a different time. Tiring but possible, so never a block. */
export function sameDay(course, others) {
  return ['midsem', 'compre'].flatMap(kind => {
    const [date, time] = (course[kind] || '').split(' '); if (!date || !time) return [];
    const w = others.filter(o => o.no !== course.no && o[kind]?.split(' ')[0] === date && o[kind] !== course[kind]).map(o => ({ no: o.no, title: o.title, time: o[kind].split(' ')[1] }));
    return w.length ? [{ kind, date, time, with: w }] : [];
  });
}
/** Finds one section of each kind for every course with no overlap. pins: {"ME F219:L":"L1"} */
export function solve(courses, pins = {}) {
  const groups = courses.flatMap(choices).map(g => {
    const pin = pins[g.c.no + ':' + g.kind];
    return pin && g.opts.some(o => o.secs.some(s => s.id === pin)) ? { ...g, pin, opts: g.opts.filter(o => o.secs.some(s => s.id === pin)) } : g;
  }).sort((a, b) => a.opts.length - b.opts.length);
  const picked = []; let steps = 0;
  const go = (i, busy) => {
    if (i === groups.length) return true;
    if (++steps > 20000) return false;
    for (const o of groups[i].opts) if (!hit(busy, o.m)) { picked[i] = o; if (go(i + 1, add(busy, o.m))) return true; }
    return false;
  };
  if (!go(0, [0, 0, 0, 0, 0, 0])) return { ok: false };
  return { ok: true, picks: groups.map((g, i) => ({ no: g.c.no, kind: g.kind, section: picked[i].secs.find(s => s.id === g.pin) || picked[i].secs[0], same: picked[i].secs.length - 1 })) };
}
/** Explains a failure: which pairs of courses can never sit together. */
export function pairClashes(courses, pins = {}) {
  const out = [];
  for (let i = 0; i < courses.length; i++) for (let j = i + 1; j < courses.length; j++) if (!solve([courses[i], courses[j]], pins).ok) out.push([courses[i].no, courses[j].no]);
  return out;
}
/** Can `course` join `base`? If so, which sections had to be used. */
export function fits(base, course, pins = {}) {
  if (base.some(b => b.no === course.no)) return { ok: true, picks: [] };
  const ex = examClashes([...base, course]).filter(e => e.a === course.no || e.b === course.no);
  if (ex.length) return { ok: false, reason: `${ex[0].kind === 'midsem' ? 'Midsem' : 'Compre'} clashes with ${ex[0].a === course.no ? ex[0].b : ex[0].a}`, exam: ex };
  const s = solve([...base, course], pins); if (s.ok) return s;
  const bad = base.filter(b => !solve([b, course], pins).ok).map(b => b.no);
  return { ok: false, reason: bad.length ? `Class hours clash with ${bad.join(' and ')}` : 'No section combination fits with your other courses' };
}

/* ---------- combinations ---------- */
export function scoreCombo(courses, scored, p, base = [], pins = {}) {
  const s = courses.map(c => scored.get(c.no)), all = [...base, ...courses];
  const fit = avg(s.map(x => x.score)) / 100;
  const best = k => { const v = s.map(x => x.factors[k]).filter(x => x != null); return v.length ? .6 * Math.max(...v) + .4 * avg(v) : null; };
  const units = all.reduce((n, c) => n + (c.U || 0), 0), cap = +p.maxUnits || Infinity;
  const workload = clamp(1 - avg(s.map(x => x.load.value)) * (p.workload === 'heavy' ? .7 : p.workload === 'light' ? 1.3 : 1));
  const topics = courses.flatMap(c => c.tags.topics), variety = topics.length ? new Set(topics).size / topics.length : 0;
  const exams = examClashes(all), tt = solve(all, pins);
  // Two exams in a day count against an elective only as far as it is a weak match for the career. Three always count.
  let doubled = 0, strain = 0;
  courses.forEach((c, i) => { for (const d of sameDay(c, all)) { doubled++; strain += d.with.length > 1 ? 1 : clamp((.8 - Math.max(s[i].factors.career ?? s[i].factors.interest ?? 0, s[i].factors.study ?? 0, s[i].factors.want ?? 0)) / .5); } });
  const spacing = clamp(1 - (['cgpa', 'light'].includes(p.priority) ? doubled : strain) * .2); // when marks come first, clear exam days always help
  const g = s.map(x => x.factors.grading).filter(x => x != null);
  const parts = { fit, interest: best('interest'), research: best('research'), career: best('career'), study: best('study'), workload, grading: g.length === s.length ? avg(g) : null, spacing, variety };
  const W = { fit: 62, workload: p.priority === 'light' ? 22 : 10, spacing: ['cgpa', 'light'].includes(p.priority) ? 16 : 10, variety: p.priority === 'balanced' ? 10 : 5, research: p.priority === 'research' ? 14 : 0, career: p.priority === 'skills' ? 14 : 0, study: p.priority === 'skills' ? 8 : 0 };
  let sum = 0, tot = 0; for (const k in W) if (W[k] && parts[k] != null) { sum += W[k] * parts[k]; tot += W[k]; }
  const issues = [];
  if (!tt.ok) issues.push('No clash-free timetable: ' + (pairClashes(all, pins).map(x => x.join(' and ')).join(', ') || 'the full set does not fit together'));
  for (const e of exams) issues.push(`${e.kind === 'midsem' ? 'Midsem' : 'Compre'} clash: ${e.a} and ${e.b}`);
  if (units > cap) issues.push(`${units} units is over your limit of ${cap}`);
  return { courses, score: Math.round(100 * sum / tot), parts, units, doubled, timetable: tt, exams, issues, ok: tt.ok && !exams.length && units <= cap };
}
/** Ranks combinations for a pattern such as {DEL:1,HUEL:2,OPEL:0}. */
export function generateCombos(pattern, byType, scored, p, base = [], pins = {}, limit = 20) {
  const pool = {};
  for (const t of Object.keys(pattern)) if (pattern[t]) {
    pool[t] = (byType[t] || []).filter(c => !c.demo && fits(base, c, pins).ok).sort((a, b) => scored.get(b.no).score - scored.get(a.no).score).slice(0, 18);
    if (pool[t].length < pattern[t]) return { combos: [], short: t, have: pool[t].length };
  }
  const pick = (a, n, i = 0) => n === 0 ? [[]] : a.slice(i).flatMap((x, k) => pick(a, n - 1, i + k + 1).map(r => [x, ...r]));
  let sets = [[]];
  for (const t in pool) { const opts = pick(pool[t], pattern[t]); sets = sets.flatMap(s => opts.map(o => [...s, ...o])); }
  const rough = sets.map(cs => ({ cs, r: avg(cs.map(c => scored.get(c.no).score)) })).sort((a, b) => b.r - a.r);
  const out = [], units = []; let tried = 0;
  for (const { cs } of rough) {
    if (tried >= 1500 || out.length >= limit * 5) break; tried++;
    if (examClashes(cs).length) continue;
    const r = scoreCombo(cs, scored, p, base, pins);
    if (r.ok) out.push(r); else if (r.timetable.ok && !r.exams.length) units.push(r.units);
  }
  out.sort((a, b) => b.score - a.score);
  return { combos: out.slice(0, limit), overUnits: !out.length && units.length ? Math.min(...units) : null };
}
