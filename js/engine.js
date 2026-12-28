// ElectiveIQ recommendation engine. Pure functions on structured data: no AI, no network, no DOM.
import { pastScore } from './grading.js';
import { CAREERS, FIELDS, MBA_FIELDS, PLAN_AS, WANTS, USES, AREA_WORDS, LEXICON, PRIORITIES, GRADES, TOPICS, SKILLS, STYLES, FACTORS } from './taxonomy.js';

export const MIN_REPORTS = 5; // below this, student reports are shown but never affect a score
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const avg = a => a.reduce((s, x) => s + x, 0) / a.length;

/* ---------- reading the profile ---------- */
export function topicsFromText(text) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9-]+/g, ' ') + ' ';
  return Object.keys(LEXICON).filter(k => LEXICON[k].some(w => t.includes(w.startsWith(' ') || w.length <= 3 ? w : ' ' + w)));
}
/** A goal in the student's words -> {names, main, also, hits}. Several goals are separated by commas, and each is read on its own. */
function pathTopics(text, list) {
  const uniq = a => [...new Set(a)], parts = String(text || '').split(',').map(x => x.trim()).filter(Boolean).map(x => {
    const raw = x.toLowerCase(), t = ' ' + raw.replace(/[^a-z0-9/-]+/g, ' ') + ' ', exact = list.find(c => c.name.toLowerCase() === raw);
    return { hit: exact ? [exact] : list.filter(c => c.words.some(w => t.includes(w.startsWith(' ') ? w : ' ' + w))), said: exact ? [] : topicsFromText(x) };
  });
  const hits = uniq(parts.flatMap(p => p.hit)), main = uniq([...hits.flatMap(c => c.main), ...parts.flatMap(p => p.said)]);
  return { hits, names: hits.map(c => c.name), main, also: uniq(hits.flatMap(c => c.also)).filter(x => !main.includes(x)) };
}
export const careerTopics = text => pathTopics(text, CAREERS);
/** Further studies: plan is 'maybe', 'ms', 'phd' or 'mba'. */
export const studyTopics = (plan, field) => (plan ? pathTopics(field, plan === 'mba' ? MBA_FIELDS : FIELDS) : { names: [], main: [], also: [] });
export const low = s => s.replace(/^[A-Z](?![A-Z])/, x => x.toLowerCase());
/** "a masters in robotics" */
export const studyAs = (plan, field) => `${PLAN_AS[plan]} in ${low(studyTopics(plan, field).names.find(n => n.toLowerCase() === String(field).trim().toLowerCase()) || String(field).trim())}`;
const NOT = /\b(no|not|avoid|hate|dislike|less|fewer|without|don'?t|never|bad at|weak|skip)\b/;
/** "What matters most?" as typed -> {goal, like, avoid}, each of like and avoid holding topics, skills and styles. */
export function readWant(text) {
  const out = { goal: null, like: { topics: [], skills: [], styles: [] }, avoid: { topics: [], skills: [], styles: [] } }, has = (t, ws) => ws.some(w => t.includes(' ' + w));
  const whole = ' ' + String(text || '').toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim() + ' ';
  out.goal = Object.keys(WANTS.goals).find(g => has(whole.replace(/[^a-z' -]+/g, ' '), WANTS.goals[g])) || (/\b(nothing|not|no|don't|avoid|without)\b[^,.;]{0,24}\b(heavy|hectic|hard|tough|difficult)\b/.test(whole) ? 'light' : null);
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
/** The three blanks: "I want to learn", "I want to avoid" and "I am good at". Everything in the second is a refusal. */
export function readBlanks(learn, avoid, good) {
  const a = readWant(learn), n = readWant(String(avoid || '').replace(new RegExp(NOT, 'gi'), ' ')), g = readWant(good), merge = (x, y) => [...new Set([...x, ...y])];
  for (const k in a.avoid) { a.avoid[k] = merge(a.avoid[k], merge(n.like[k], n.avoid[k])); a.like[k] = a.like[k].filter(x => !a.avoid[k].includes(x)); }
  a.goal ||= n.goal || (/\b(heavy|tough|hard|difficult|stress|pressure)/i.test(avoid || '') ? 'light' : null);
  a.good = merge(g.like.skills, Object.keys(USES).filter(s => USES[s].some(t => g.like.topics.includes(t))));
  return a;
}
/** Class times a student wants kept free, from their comment: "no 8 am classes", "keep Saturday free". Hour 1 is 8 am, and hours 9 and 10 are after 4 pm. */
export function readTimes(text) {
  const out = { early: false, late: false, days: [] };
  for (const x of String(text || '').toLowerCase().replace(/[’]/g, "'").split(/[,;.\n]|\bbut\b/)) {
    if (!NOT.test(x) && !/\b(free|off|holiday|cannot|can't|cant|sleep)\b/.test(x)) continue;
    if (/\b(8 ?a\.?m|8 ?o'?clock|early|morning|first hour)/.test(x)) out.early = true;
    if (/\b(evening|late class|late hour|after 4)/.test(x)) out.late = true;
    ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].forEach((d, i) => { if (new RegExp(`\\b(${d}|${d.slice(0, 3)})s?\\b`).test(x) && !out.days.includes(i)) out.days.push(i); });
  }
  return out;
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const timeNames = t => [t.early && '8 am classes', t.late && 'evening classes', ...t.days.map(d => `${DAYS[d]} classes`)].filter(Boolean);
/** Which of those times a course cannot avoid, whichever section is chosen. */
export function timeHits(c, t) {
  const kinds = Object.values((c.sections || []).reduce((o, s) => { (o[s.kind] ||= []).push(s); return o; }, {})), stuck = f => kinds.some(g => g.every(s => s.slots.some(f)));
  return [t.early && stuck(x => x.h === 1) && 'an 8 am class', t.late && stuck(x => x.h >= 9) && 'an evening class', ...t.days.map(d => stuck(x => x.d === d) && `a ${DAYS[d]} class`)].filter(Boolean);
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
  if (b.sem) { // a CDC of this branch in any semester, or the same subject under another code, is never an elective
    const cdc = b.cdc ||= new Set(Object.values(b.sem).flat().flatMap(n => [n, ...(db.equal.find(g => g.includes(n)) || [])]));
    if (cdc.has(c.no)) return null;
  }
  if (!c.tags.topics.length) return null;
  if (c.humanities) return 'HUEL';
  if (b.depts.some(d => db.dels?.[d]?.includes(c.no))) return 'DEL'; // another department's course on this branch's official list
  if (c.bar?.some(d => b.depts.includes(d))) return null; // meant for other branches
  if (c.own && !b.depts.includes(c.dept)) return null; // written for one department's students
  if (c.core && !(OPEN_CORE.includes(c.dept) && !b.depts.includes(c.dept))) return null;
  // One class can be listed under several codes: keep the student's own, or the main one.
  const home = b.home || [b.depts[0]];
  if (c.same && !home.includes(c.dept)) return null;
  if (db.courses.some(x => x.same === c.no && (home.includes(x.dept) || b.depts.some(d => db.dels?.[d]?.includes(x.no))))) return null;
  return b.depts.includes(c.dept) ? 'DEL' : 'OPEL';
}
/** What students call their branch, for those who type its name instead of its code. "Chem" is left out: it can mean two branches. */
const CALLED = { A1: 'chemical che', A2: 'civil ce', A3: 'eee ee electrical electricalandelectronics electricalelectronics', A4: 'mech mechanical me', A5: 'pharma pharmacy bpharm bpharma', A7: 'cs cse csis computer computers', A8: 'eni instrumentation electronicsandinstrumentation electronicsinstrumentation instru', AA: 'ece communication electronicsandcommunication electronicscommunication', AB: 'manu manufacturing', AD: 'mnc mac mathematicsandcomputing mathsandcomputing mathscomputing', AJ: 'environmental envs environmentalandsustainability', B1: 'bio biology biological', B2: 'chemistry', B3: 'eco econ economics', B4: 'math maths mathematics', B5: 'phy physics', B7: 'nano semiconductor semiconductorandnano' };
/** "A4", "b4a7" or a full ID such as 2025A7PS0001P. A dual code gives the dual degree where its chart is loaded, else the first degree. */
export function branchOf(text, db) {
  const plain = String(text || '').toLowerCase().replace(/[^a-z]/g, '').replace(/(engineering|engg|sciences?)$/, ''), named = Object.keys(CALLED).find(k => CALLED[k].split(' ').includes(plain)); if (named && db.branches[named]) return named;
  const m = /^(?:20\d\d)?([AB][0-9A-Z])([AB][0-9A-Z])?(?=PS|TS|\d|$)/.exec(String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, ''));
  return m && db.branches[m[1]] ? (m[2] ? [m[1] + m[2], m[2] + m[1]].find(k => db.branches[k]) || m[1] : m[1]) /* A4B1 means B1A4 */ : null;
}
/** Prerequisites judged for one student. state: 'unlisted' | 'none' | 'met' | 'missing'.
 *  done = electives the student says are finished; before = finished before this semester; now = taken this semester, which only satisfies a "~" (co-requisite). */
export function prereqStatus(c, code, db, now = db.branches[code]?.preset || [], done = []) {
  if (!c.prereq) return { state: 'unlisted', needs: [] };
  if (!c.prereq.length) return { state: 'none', needs: [] };
  const b = db.branches[code], widen = a => new Set(a.flatMap(n => [n, ...(db.equal.find(g => g.includes(n)) || [])]));
  // A CDC the student removed counts as finished, except when Economics was only swapped with Management.
  const swapped = n => ['ECON F211', 'MGTS F211'].includes(n) && ['ECON F211', 'MGTS F211'].some(x => now.includes(x));
  const before = widen([...done, ...db.first, ...(b?.before || []), ...(b?.preset || []).filter(n => !now.includes(n) && !swapped(n))]), current = widen(now);
  const own = !!b?.preset?.includes(c.no); // the branch's own plan decides when its CDCs are taken
  const title = n => db.names[n] || db.courses.find(x => x.no === n)?.title;
  const needs = c.prereq.map(g => {
    const opts = g.map(n => ({ no: n.replace('~', ''), co: n[0] === '~' })), done = opts.find(o => before.has(o.no)), co = opts.find(o => o.co && current.has(o.no));
    const names = [...new Map(opts.map(o => [title(o.no), o.no]).filter(x => x[0]).reverse())].reverse().map(([t, no]) => ({ t, no }));
    return { names, ok: !!(done || co || own), own: own && !done && !co, doing: !done && !co && opts.some(o => current.has(o.no)), co: opts.every(o => o.co) };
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
  if ((!want.length && !also.length) || !topics.length) return null; // a project topic of the student's own may have no subject we know
  const hits = topics.map((t, i) => (want.includes(t) || also.includes(t) ? (want.includes(t) ? 1 : .7) * (i === 0 ? 1 : i === 1 ? .8 : .6) : 0));
  const best = Math.max(...hits), rest = hits.reduce((a, b) => a + b, 0) - best;
  return clamp(.08 + .72 * best + .25 * rest);
};
export function scoreCourse(c, p, reports) {
  const f = {}, why = [], watch = [], name = (o, ks) => { const a = ks.map(k => (o[k] === 'AI' ? 'AI' : o[k].toLowerCase())); return a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1); };
  const { topics, skills, styles } = c.tags;

  f.interest = overlap(p.interests || [], topics);
  const ti = topics.filter(t => (p.interests || []).includes(t));
  if (ti.length) why.push({ f: 'interest', t: `Matches your interest in ${name(TOPICS, ti)}` });

  const research = topicsFromText(p.sop), career = careerTopics(p.career);
  f.research = overlap(research, topics); f.career = overlap(career.main, topics, career.also);
  const tr = topics.filter(t => research.includes(t)), tc = topics.filter(t => career.main.includes(t)), ta = topics.filter(t => career.also.includes(t));
  const path = (k, ts) => { const n = career.hits.filter(x => ts.some(t => x[k].includes(t))).map(x => low(x.name)).slice(0, 2); return n.length ? n.join(' and ') : 'your career goal'; };
  if (tr.length) why.push({ f: 'research', t: `Connects to your research plan through ${name(TOPICS, tr)}` });
  if (tc.length) why.push({ f: 'career', t: `Builds ${name(TOPICS, tc)} for ${path('main', tc)}` }); else if (ta.length) why.push({ f: 'career', t: `${name(TOPICS, ta).replace(/^./, x => x.toUpperCase())} goes well with ${path('also', ta)}` });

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
  else if (f.workload > .85) why.push({ f: 'workload', t: 'The weekly load is manageable' });
  if (load.value > room + .2) watch.push('Heavy for your semester');

  const g = gradingOf(reports);
  f.grading = pastScore(c.past) ?? (g.usable ? clamp((g.mean - 4) / 6) : null);

  if (c.past) { // say what happened, never a promise
    const { g, up } = c.past, a = x => (x[0] === 'A' ? 'an ' : 'a ') + x;
    if (f.grading >= .56) why.push({ f: 'grading', t: up != null && up <= 0 ? `The average student got an A last time${c.past.n < 2 ? ', though only one semester is on record' : ''}` : g && up != null && up <= 18 ? `The average student got ${a(g)} last time, and an A was only ${up}% above the average` : `The average student got ${a(g)} last time` });
    else if (marks && f.grading < .42) watch.push(up >= 35 ? `Tougher grading: an A was ${up}% above the class average` : `Tougher grading: the average student got ${a(g)}`);
  }
  const w = { ...(PRIORITIES[p.priority] || PRIORITIES.balanced).w, ...(f.study != null && { study: ({ skills: 30, balanced: 16, research: 20 }[p.priority] || 8) * (p.study.plan === 'maybe' ? .5 : 1) }), ...(f.want != null && { want: 40 }) };
  let sum = 0, tot = 0, all = 0;
  for (const k in w) { all += w[k]; if (f[k] != null) { sum += w[k] * f[k]; tot += w[k]; } }
  if (marks && f.grading == null) { sum += w.grading * .4; tot += w.grading; } // unknown grading is a small risk, never a plus
  if (/ F4\d\d/.test(c.no) && !c.prereq?.length && !(p.year > 2)) watch.unshift('A 400-level course, usually taken later. No prerequisite is listed for it');
  why.sort((a, b) => w[b.f] * (f[b.f] || 0) - w[a.f] * (f[a.f] || 0));
  const times = p.times ? timeHits(c, p.times) : []; if (times.length) watch.unshift(`Has ${times.join(' and ')}, which you wanted to avoid`);
  const early = Math.min(.2, times.length * .1) + (p.year > 2 ? (level > 3 && marks ? .05 : 0) : level > 3 ? (marks ? .16 : p.year ? .12 : .06) : level > 2 && marks ? .05 : 0); // higher levels come later, and are a risk when marks matter most
  return { score: Math.round(100 * clamp((tot ? sum / tot : 0) - early)), factors: f, weights: w, coverage: all ? tot / all : 0, why, watch, load, times, grading: g };
}

/* ---------- projects with a professor ---------- */
const HOME = { MF: 'ME', INSTR: 'EEE', ECE: 'EEE', MAC: 'MATH', ENVS: 'CHE', SNS: 'PHY' };
const STOP = new Set(['and', 'the', 'for', 'with', 'using', 'based', 'study', 'project', 'design', 'analysis', 'system', 'systems', 'engineering', 'development', 'about', 'something', 'related', 'theory', 'theories']);
const stems = t => String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.slice(0, 5));
/** How close a project area is to what a student typed, 0 to 1: words shared with its title, then shared topics. */
export function areaMatch(text, area) {
  const one = String(text || '').replace(/ies\b/gi, 'y').replace(/([^s])s\b/gi, '$1'), said = stems(one), title = stems(`${area.title} ${AREA_WORDS[area.id] || ''}`), t = careerTopics(`${text}, ${one}`), words = said.length ? said.filter(w => title.includes(w)).length / Math.min(said.length, 3) : 0;
  const topics = t.main.length ? overlap(t.main, area.topics) - .08 : 0;
  return clamp(.65 * clamp(words) + .45 * clamp(topics));
}
/** Home department for projects: branches without project areas of their own use the closest one. */
export const projectHome = b => HOME[b.depts[0]] || b.depts[0];
/** A word without its ending, so "relativity" and "relativistic" meet. */
export const root = w => w === 'news' ? w : w.replace(/ies$/, 'y').replace(/([^su])s$/, '$1').replace(/(ation|ity|ic|ical|istic|ing|ed|al)$/, m => (w.length - m.length > 4 ? '' : m)).slice(0, 9);
const roots = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(root);
/** The words of scripts/topic-words.txt and topic-phrases.txt ({ "PHY9": "relativ ..." }) as a map from each word or phrase to its departments. */
export const topicIndex = words => new Map(words.flatMap(([depts, list]) => { const d = depts.split(' ').map(x => /^([A-Z]+)(\d+)$/.exec(x)).map(m => [m[1], +m[2]]); return list.split(',').map(w => [roots(w).join(' '), d]); }));
/** The department a topic belongs to, or null when its words don't settle it. Then the student chooses: we never guess. Their own department wins a close call. */
export function topicDept(text, index, home) {
  const w = roots(text), got = {}, used = new Set();
  for (let n = 4; n; n--) for (let i = 0; i + n <= w.length; i++) { // the longest phrase first, and each word once
    const at = Array.from({ length: n }, (_, k) => i + k), d = at.some(k => used.has(k)) ? null : index.get(at.map(k => w[k]).join(' ')); if (!d) continue;
    for (const k of at) used.add(k); for (const [x, v] of d) got[x] = (got[x] || 0) + v;
  }
  const [a, b] = Object.entries(got).sort((x, y) => y[1] - x[1]); if (!a || a[1] < 5) return null;
  if (got[home] >= .7 * a[1]) return home;
  return !b || a[1] >= 1.5 * b[1] ? a[0] : null;
}
/** Study projects as course-like objects, best first. In the student's own department they count as a DEL, elsewhere as an OPEL.
 *  A humanities one (HSS F266) is in the official list of humanities electives. p.explore: what they want a project in.
 *  p.topic: {title, dept, prof} when they have already decided, which is then the only project. */
export function projectsFor(code, db, p) {
  const b = db.branches[code]; if (!b || !db.projects) return [];
  const homes = (b.dual ? b.dual.map(k => db.branches[k]) : [b]).map(x => [projectHome(x), x.depts[0]]), marks = ['cgpa', 'light'].includes(p.priority);
  const make = a => { const own = homes.find(x => x[0] === a.dept); return { no: `${own ? own[1] : a.dept} ${a.dept === 'MGTS' ? 'project' : 'F266'}:${a.id}`, title: a.title, U: 3, L: 0, dept: a.dept, sections: [], midsem: '', compre: '', prereq: [], tags: { topics: a.topics, skills: a.skills, styles: ['projects', 'writing'] }, project: a, type: own ? 'DEL' : a.dept === 'HSS' ? 'HUEL' : 'OPEL' }; };
  if (p.topic?.title) {
    const title = p.topic.title.trim().replace(/^./, x => x.toUpperCase()), dept = p.topic.dept, near = db.projects.areas.filter(a => a.dept === dept).map(a => [areaMatch(title, a), a]).sort((x, y) => y[0] - x[0])[0], close = near?.[0] >= .4 ? near[1] : null; // only an area that is plainly the same thing
    const c = make({ dept, id: 'own', title, chosen: true, area: close?.title, topics: careerTopics(title).main.slice(0, 3).concat(close?.topics || []).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4), skills: close?.skills || ['analysis'], profs: p.topic.prof?.trim() ? [p.topic.prof.trim().replace(/^(prof|dr)\.?\s+/i, '')] : close?.profs || [], named: !!p.topic.prof?.trim() });
    const s = scoreCourse(c, p, []); return [{ c, s: { ...s, score: Math.max(s.score, 85) }, rank: 1 }]; // they have chosen it, so it suits them
  }
  return db.projects.areas.map(a => {
    const c = make(a), s = scoreCourse(c, p, []), hours = Math.max(...(db.projects.depts[a.dept].hours.match(/\d+/g) || [6]).map(Number)), wish = p.explore ? areaMatch(p.explore, a) : 0;
    const match = (marks ? s.factors.strength ?? .5 : Math.max(s.factors.career ?? .1, s.factors.study ?? 0)) + ((s.factors.want ?? .3) - .3) * .5;
    if (wish > .15) { s.why.unshift({ f: 'explore', t: `Close to what you want to explore: ${p.explore.trim()}` }); s.score = Math.round(Math.max(s.score, 60 + 35 * wish)); }
    return { c, s, wish, rank: (match + (c.type === 'DEL' ? .12 : 0) - Math.max(0, hours - 6) * (marks ? .03 : .01)) * (p.explore ? .2 : 1) + 4 * wish }; // what they ask for comes before the career guess
  }).sort((x, y) => y.rank - x.rank);
}

/* ---------- semesters and credits ---------- */
export const SEMS = ['2-1', '2-2', '3-1', '3-2', '4-1', '4-2'];
/** The semesters a student can plan here. Only the even ones: the odd ones wait for their new timetable. The charts keep all six, to know what is finished and what is left. */
export const OPEN = ['2-2', '3-2', '4-2'];
/** The same data seen from one semester: that semester's CDCs, and everything before it as finished. */
/** Environmental Studies is a CDC that part of a batch does in 2-1 and the rest in 2-2, whatever the chart says. `when` is the student's own semester for it. */
export const EVS = 'BITS F225';
/** Every chart has it except B.E. Environmental and Sustainability's. */
export const hasEvs = b => ['2-1', '2-2'].some(s => b.sem[s].includes(EVS));
export function moveEvs(db, code, when) {
  const b = db.branches[code]; if (!b || !['2-1', '2-2'].includes(when) || b.sem[when].includes(EVS) || !hasEvs(b)) return db;
  const sem = { ...b.sem }; for (const s of ['2-1', '2-2']) sem[s] = s === when ? [...sem[s], EVS] : sem[s].filter(n => n !== EVS);
  return { ...db, branches: { ...db.branches, [code]: { ...b, sem } } };
}
export function atSem(db, sem) {
  const held = b => (sem === '3-2' && b.held) || [], of = b => (b.sem[sem] || []).filter(n => !held(b).includes(n));
  const have = new Set(db.courses.map(c => c.no)), i = SEMS.indexOf(sem);
  return { ...db, sem, branches: Object.fromEntries(Object.entries(db.branches).map(([k, b]) => [k, { ...b, ...(held(b).length && { note: `The official chart also has ${held(b).map(n => `${db.names[n]} (${n})`).join(' and ')} in 3-2, but it clashes with your second degree’s CDCs in this timetable, so we left it out. Ask your department when to take it.` }), cdc: undefined, preset: of(b).filter(n => have.has(n)), untimed: of(b).filter(n => !have.has(n)), before: SEMS.slice(0, i).flatMap(s => b.sem[s] || []) }])) };
}
/** Adds the 40 dual degrees (M.Sc. with B.E.). The official charts are all put together the same way: second year is the M.Sc.'s,
 *  third year is the M.Sc.'s third plus the B.E.'s second, fourth year is the B.E.'s third. What both degrees teach is done once. */
export function withDuals(db) {
  const D = db.dual, once = ['MATH F211', 'BITS F225', 'ECON F211', 'MGTS F211'], out = { ...db.branches };
  for (const [m, a] of Object.entries(db.branches).filter(([k]) => k[0] === 'B')) for (const [e, b] of Object.entries(db.branches).filter(([k, x]) => k[0] === 'A' && /^B\.E\./.test(x.name))) {
    const code = m + e, seen = new Set(Object.values(a.sem).flat().flatMap(n => [n, ...(db.equal.find(g => g.includes(n)) || [])])); for (const n of D.keep?.[m] || []) seen.delete(n); // on the official chart even though the M.Sc. has the same subject
    const own = s => b.sem[s].filter(n => !once.includes(n) && !seen.has(n) && !D.skip[code]?.includes(n)), late = D.late[code] || [];
    const sem = { '2-1': a.sem['2-1'], '2-2': a.sem['2-2'], '3-1': [...a.sem['3-1'], ...own('2-1')], '3-2': [...a.sem['3-2'].filter(n => !late.includes(n)), ...own('2-2')], '4-1': own('3-1'), '4-2': [...late, ...own('3-2')] };
    out[code] = { name: `${a.name} with ${b.name}`, dual: [m, e], ...(D.held[code] && { held: D.held[code] }), home: [a.depts[0], b.depts[0]], depts: [...a.depts, ...b.depts], sem, preset: sem['2-2'].filter(n => a.preset.includes(n)), before: sem['2-1'], need: { h: a.need.h, d: a.need.d, e: b.need.d, o: 0 }, least: { h: a.least.h, d: a.least.d, e: b.least.d, o: 0 } }; // d: the M.Sc.'s DELs, e: the B.E.'s. The DELs of each are the open electives of the other
  }
  return { ...db, branches: out };
}
/** Each minor for one branch. A course is 'cdc' (compulsory in the student's own degree), 'now' (this semester), 'later' (in the other
 *  timetable) or 'no' (in neither). `fit` says how well this semester's courses suit the student. At most 2 CDCs count towards a minor. */
export function minorsFor(db, code, scored) {
  const b = db.branches[code], here = new Map(db.courses.map(c => [c.no, c])), there = new Set(db.other.only.map(x => x[0]));
  const cdc = new Set(Object.values(b?.sem || {}).flat().flatMap(n => [n, ...(db.equal.find(g => g.includes(n)) || [])]));
  const course = g => { const own = g.find(n => cdc.has(n)), now = g.find(n => here.has(n)), at = g.find(n => there.has(n)), no = own || now || at || g[0]; return { no, at: own ? 'cdc' : now ? 'now' : at ? 'later' : 'no' }; };
  return db.minors.list.map(m => {
    const core = m.core.map(course), more = m.more.map(course), all = [...core, ...more], on = all.filter(x => x.at === 'now' || x.at === 'later').length, mine = all.filter(x => x.at === 'cdc').length;
    const top = all.filter(x => x.at === 'now').map(x => scored?.get(x.no)?.score || 0).sort((x, y) => y - x).slice(0, 3);
    const own = core.filter(x => x.at === 'cdc').length > 2 || (m.name === 'Computing and Intelligence' && !!b?.depts.includes('CS')), missing = core.filter(x => x.at === 'no').length;
    return { ...m, core, more, own, missing, mine: Math.min(2, mine), can: !own && !missing && on + Math.min(2, mine) >= m.n, fit: top.length ? avg(top) + 4 * Math.min(2, mine) : 0 };
  }).sort((x, y) => y.can - x.can || x.own - y.own || y.fit - x.fit);
}
export const LIMIT = 25; // units a semester
/** Electives a semester on the official charts, 2-1 to 4-1. Nearly the same for every branch. */
const CHART = [1, 1, 3, 3, 4];
const DUALCHART = [1, 2, 0, 0, 3, 4, 2]; // a dual degree, 2-1 to 5-1
const PS = 20, HALF = 9; // Practice School II (a thesis is 16), and the 9-credit thesis in 5-1 of a dual degree
const KEY = { HUEL: 'h', DEL: 'd', OPEL: 'o' }, add4 = e => e.h + e.d + e.e + e.o;
/** Which requirement a DEL counts towards: 'd' in a single degree. In a dual degree 'd' is the M.Sc.'s and 'e' the B.E.'s, and a course on both lists can go to either. */
export function halves(c, b, db) {
  if (!b.dual) return ['d'];
  const on = b.dual.map(k => db.branches[k]).map(x => (c.project ? projectHome(x) === c.dept : x.depts.includes(c.dept) || x.depts.some(d => db.dels?.[d]?.includes(c.no))));
  return ['d', 'e'].filter((_, i) => on[i]);
}
/** Takes one elective off what is left, a whole course at a time: from its own requirement first, else from the open electives. Says which, or null when it is extra. */
export function spend(left, x) {
  const k = [].concat(x.k || KEY[x.t]).find(y => left[y] > 0) || (left.o > 0 ? 'o' : null); if (k) left[k] = Math.max(0, left[k] - (x.u ?? 3)); return k;
}
/** What is left in the degree from the start of `sem`, in credits, as the Academic Bulletin counts it. did = elective credits the student says are finished, {h, d, e, o}, or null when they haven't said. */
export function creditPlan(b, db, sem, did = null) {
  const sum = a => a.reduce((n, x) => n + (db.units[x] || 0), 0), i = SEMS.indexOf(sem), all = SEMS.flatMap(s => b.sem[s] || []), chart = b.dual ? DUALCHART : CHART, ps = b.dual ? PS + HALF : PS, back = !b.dual && sem === '4-2', at = back ? 4 : i; // `back` from Practice School in 4-1: the same electives are left, and it is done
  const cdc = sum(SEMS.slice(i).flatMap(s => b.sem[s] || [])), now = sum(b.sem[sem] || []), need = { e: 0, ...b.need };
  const got = Object.fromEntries(['h', 'd', 'e', 'o'].map(k => [k, Math.max(0, +did?.[k] || 0)])), over = k => Math.floor(Math.max(0, got[k] - need[k]) / 3) * 3; // a whole extra HUEL or DEL counts as an open elective
  const electives = { h: Math.max(0, need.h - got.h), d: Math.max(0, need.d - got.d), e: Math.max(0, need.e - got.e), o: Math.max(0, need.o - got.o - over('h') - over('d') - over('e')) };
  const courses = Object.values(electives).reduce((n, x) => n + Math.ceil(x / 3), 0), sems = chart.length - at; // this semester up to 4-1, or 5-1 in a dual degree
  return { known: did != null, need, got, electives, credits: add4(electives), courses, cdc, now, sems, chart: chart[at], pace: courses && Math.min(courses, chart[at] + Math.max(0, courses - chart.slice(at).reduce((a, x) => a + x, 0))), ps: back ? 0 : ps, dual: !!b.dual, fixed: b.dual ? HALF : 0,
    total: sum(db.first.filter(n => !all.includes(n))) + sum(all) + add4(need) + ps };
}

/* ---------- mixes: how many of each type to take ---------- */
/** What each student weighs when two mixes are compared. */
const MIXW = { cgpa: { fit: 28, load: 22, exams: 14, grading: 26, degree: 10 }, light: { fit: 18, load: 42, exams: 18, grading: 14, degree: 8 }, skills: { fit: 46, load: 8, exams: 8, grading: 6, degree: 32 }, balanced: { fit: 34, load: 14, exams: 12, grading: 10, degree: 30 } };
export const MIXKEYS = ['fit', 'load', 'exams', 'grading', 'degree'];
/** Every mix of DEL, HUEL and OPEL that fits under the unit limit, each filled with its best courses, best mix first.
 *  project: 'yes' (only mixes with one), 'no', or 'maybe' (both). `cap` is the room left in units after CDCs whose hours are unknown. */
export function mixes({ by, scored, p, base, projects = [], project = 'maybe', plan, cap = LIMIT }) {
  const used = base.reduce((n, c) => n + (c.U || 0), 0), room = cap - used, out = [], T = ['DEL', 'HUEL', 'OPEL'], K = KEY;
  const own = projects.find(c => c.type === 'DEL'), other = projects.find(c => c.type === 'OPEL'), options = [...(project === 'yes' ? [] : [null]), ...(project === 'no' ? [] : [own, other].filter(Boolean))];
  const w = MIXW[p.priority] || MIXW.balanced, most = Math.min(4, Math.floor((room + 1) / 3));
  for (const pr of options) for (let d = 0; d <= most; d++) for (let h = 0; h + d <= most; h++) for (let o = 0; o + h + d <= most; o++) {
    const n = d + h + o, all = { DEL: d + (pr?.type === 'DEL'), HUEL: h, OPEL: o + (pr?.type === 'OPEL') }, size = n + (pr ? 1 : 0);
    if (!size || size > 4) continue;
    if (plan?.known && plan.credits) { // each course should still count towards the degree
      const left = { ...plan.electives }; if (Object.entries(all).some(([t, m]) => Array.from({ length: m }).some(() => !spend(left, { t, k: t === 'DEL' ? ['d', 'e'] : 0 })))) continue;
    }
    const q = { ...p, maxUnits: cap - (pr ? 3 : 0) }, r = n ? generateCombos({ DEL: d, HUEL: h, OPEL: o }, by, scored, q, base, {}, 1, n > 2 ? 7 : n > 1 ? 12 : 18).combos[0] : scoreCombo([], scored, q, base);
    if (!r || (n && !r.ok) || used + (pr ? 3 : 0) + r.courses.reduce((a, c) => a + c.U, 0) > cap) continue;
    const slots = [...r.courses.map(c => ({ t: T.find(t => by[t].includes(c)), no: c.no })), ...(pr ? [{ t: pr.type, no: pr.no }] : [])].sort((a, b) => T.indexOf(a.t) - T.indexOf(b.t));
    out.push(mixStats({ key: `${all.DEL}${all.HUEL}${all.OPEL}${pr ? K[pr.type] : ''}`, slots, project: !!pr }, [...r.courses, ...(pr ? [pr] : [])], { scored, base, plan, w, used }));
    if (pr?.type === 'OPEL') out.at(-1).score -= .03; // a professor in your own department is easier to reach
  }
  const full = out.filter(m => m.units + (LIMIT - cap) >= 16); // 16 is the least a semester normally holds
  return (full.length ? full : out).sort((a, b) => b.score - a.score || a.units - b.units);
}
/** What a choice of electives leaves for the semesters after this one, in credits. `slots` are the courses taken: type, requirement `k` and credits `u`; `moved` the credits of compulsory courses put off. Null when there is no later semester, or the student hasn't said what is done. */
export function laterLoad(plan, slots, moved = 0) {
  if (!plan?.known || plan.sems < 2) return null;
  const e = { ...plan.electives }; for (const x of slots) spend(e, x);
  const left = add4(e); return { left, counted: plan.credits - left, sems: plan.sems - 1, credits: (plan.cdc - plan.now + plan.fixed + Math.max(0, moved) + left) / (plan.sems - 1) };
}
/** How well a mix moves the degree on: enough courses for the pace needed, more than one type, and HUELs in second year as on the official chart. */
function degreeFit(m, n, plan) {
  if (!plan?.known || !plan.credits) return clamp(n / 3);
  const types = new Set(m.slots.map(x => x.t)), open = Object.values(plan.electives).filter(Boolean).length;
  const early = clamp(laterLoad(plan, m.slots) ? laterLoad(plan, m.slots).counted / Math.min(plan.credits, 18) : 1); // every elective done now makes the later semesters lighter
  return clamp(.55 * clamp(n / Math.min(plan.courses, Math.max(2, Math.min(4, plan.pace)))) + .25 * early + .2 * types.size / Math.max(1, Math.min(open, n)) - (plan.sems > 3 && plan.electives.h && !types.has('HUEL') ? .25 : 0));
}
/** The five things two mixes are compared on, each 0 to 1, with the plain fact behind it. */
export function mixStats(m, courses, { scored, base, plan, w, used }) {
  const s = courses.map(c => scored.get(c.no)), units = used + courses.reduce((n, c) => n + (c.U || 0), 0), all = [...base, ...courses];
  const same = courses.reduce((n, c) => n + sameDay(c, all).length, 0), g = courses.map((c, i) => (c.past || s[i].factors.grading != null ? s[i].factors.grading : null)).filter(x => x != null);
  const part = { fit: avg(s.map(x => x.score)) / 100, load: clamp((27 - units) / 14 - avg(s.map(x => x.load.value)) * .15 + .1), exams: clamp(1 - same * .2), grading: g.length ? avg(g) : null, degree: degreeFit(m, courses.length, plan) };
  let sum = 0, tot = 0; for (const k of MIXKEYS) if (part[k] != null) { sum += w[k] * part[k]; tot += w[k]; }
  return { ...m, courses, units, same, part, score: sum / tot, graded: g.length };
}
export const mixWeights = p => MIXW[p.priority] || MIXW.balanced;

/* ---------- timetable ---------- */
const masks = slots => { const m = [0, 0, 0, 0, 0, 0]; for (const s of slots) m[s.d] |= 1 << s.h; return m; };
const hit = (a, b) => { for (let i = 0; i < 6; i++) if (a[i] & b[i]) return true; return false; };
const add = (a, b) => a.map((x, i) => x | b[i]);
/** Days with hours 4, 5 and 6 all taken. The timetable asks students to keep one of them free for lunch. */
const LUNCH = 1 << 4 | 1 << 5 | 1 << 6, hungry = m => m.flatMap((x, d) => ((x & LUNCH) === LUNCH ? [d] : []));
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
export function solve(courses, pins = {}, lunch = false) {
  const groups = courses.flatMap(choices).map(g => {
    const pin = pins[g.c.no + ':' + g.kind];
    return pin && g.opts.some(o => o.secs.some(s => s.id === pin)) ? { ...g, pin, opts: g.opts.filter(o => o.secs.some(s => s.id === pin)) } : g;
  }).sort((a, b) => a.opts.length - b.opts.length);
  const picked = []; let steps = 0;
  const go = (i, busy) => {
    if (i === groups.length) return true;
    if (++steps > 20000) return false;
    for (const o of groups[i].opts) if (!hit(busy, o.m) && !(lunch && hungry(add(busy, o.m)).length)) { picked[i] = o; if (go(i + 1, add(busy, o.m))) return true; }
    return false;
  };
  if (!go(0, [0, 0, 0, 0, 0, 0])) return { ok: false };
  return { ok: true, picks: groups.map((g, i) => ({ no: g.c.no, kind: g.kind, section: picked[i].secs.find(s => s.id === g.pin) || picked[i].secs[0], same: picked[i].secs.length - 1 })) };
}
/** The sections of `base` that leave room for `course`, for each course and kind where some of them don't. */
export function sectionsFor(base, course) {
  const out = [];
  for (const c of base) for (const kind of ['L', 'T', 'P']) {
    const l = c.sections.filter(x => x.kind === kind); if (l.length < 2) continue;
    const can = cs => l.filter(x => solve(cs, { [`${c.no}:${kind}`]: x.id }).ok).map(x => x.id), yes = can([...base, course]);
    if (yes.length < l.length && yes.length < can(base).length) out.push({ no: c.no, title: c.title, kind, yes, not: l.map(x => x.id).filter(x => !yes.includes(x)) });
  }
  return out;
}
/** The same, trying first for sections that leave a lunch hour every day. `days` are the ones where nothing could. */
export function withLunch(courses) {
  const a = solve(courses, {}, true); if (a.ok) return { ...a, days: [] };
  const b = solve(courses); return b.ok ? { ...b, days: hungry(b.picks.reduce((m, p) => add(m, masks(p.section.slots)), [0, 0, 0, 0, 0, 0])) } : b;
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
  if (ex.length) return { ok: false, exam: ex, reason: [...new Set(ex.map(x => (x.a === course.no ? x.b : x.a)))].map((no, i) => { // midsem and compre with the same course read as one line
    const l = ex.filter(x => x.a === no || x.b === no), t = `${l.map(x => x.kind).join(' and ')} clash${l.length > 1 ? '' : 'es'} with ${no} (${l.map(x => when(x.when)).join('; ')})`; return i ? t : t[0].toUpperCase() + t.slice(1);
  }).join(', and ') };
  const s = solve([...base, course], pins); if (s.ok) return s;
  // Worked out only when someone asks: the courses it can never sit with, or else the smallest group that together leaves no free section.
  return { ok: false, get reason() {
    const bad = base.filter(b => !solve([b, course], pins).ok).map(b => b.no); if (bad.length) return `Class hours clash with ${bad.join(' and ')}`;
    let set = [...base]; for (const b of base) { const less = set.filter(x => x !== b); if (!solve([...less, course], pins).ok) set = less; }
    return `Class hours clash with ${set.map(b => b.no).join(' and ')} together`;
  } };
}

/* ---------- combinations ---------- */
export function scoreCombo(courses, scored, p, base = [], pins = {}) {
  const s = courses.map(c => scored.get(c.no)), all = [...base, ...courses];
  const fit = avg(s.map(x => x.score)) / 100;
  const best = k => { const v = s.map(x => x.factors[k]).filter(x => x != null); return v.length ? .6 * Math.max(...v) + .4 * avg(v) : null; };
  const units = all.reduce((n, c) => n + (c.U || 0), 0), cap = +p.maxUnits || Infinity;
  const workload = clamp(1 - avg(s.map(x => x.load.value)) * (p.workload === 'heavy' ? .7 : p.workload === 'light' ? 1.3 : 1));
  const topics = courses.flatMap(c => c.tags.topics), variety = topics.length ? new Set(topics).size / topics.length : 0;
  const own = new Set(base.map(c => c.no)), exams = examClashes(all).filter(e => !(own.has(e.a) && own.has(e.b))), // two compulsory courses can clash in a tentative timetable; that is no fault of the mix
     tt = solve(all, pins);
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
export function generateCombos(pattern, byType, scored, p, base = [], pins = {}, limit = 20, size = 18) {
  const pool = {};
  for (const t of Object.keys(pattern)) if (pattern[t]) {
    pool[t] = (byType[t] || []).filter(c => !c.demo && fits(base, c, pins).ok).sort((a, b) => scored.get(b.no).score - scored.get(a.no).score).slice(0, size);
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
const MONTH = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** The academic year of the exam dates in both timetables, needed for the day of the week: 2026 covers October to December 2026 and March to May 2027. Set to null when a student loads another timetable, since its year is not known. */
export const EXAMS = { year: 2026 };
/** "9 Mar" with its day: "Mon 9 Mar". */
export const dated = (d, m) => `${EXAMS.year ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(EXAMS.year + (m < 7), m - 1, d)).getUTCDay()] + ' ' : ''}${+d} ${MONTH[+m]}`;
/** "09/03 AN1" -> "Mon 9 Mar, afternoon". With `slot`, the official slot name follows: "Mon 9 Mar, afternoon (AN1)". */
export const when = (x, slot) => { const m = /^(\d+)\/(\d+)\s*((FN|AN)\d?)?/.exec(x || ''); return m ? `${dated(m[1], m[2])}${m[3] ? `, ${m[4] === 'FN' ? 'morning' : 'afternoon'}${slot ? ` (${m[3]})` : ''}` : ''}` : 'not listed'; };
const flat = s => String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
/** How well a name or course ID matches: 4 whole words, 3 the start of the name, 2 starts of words, 1 inside a word, 0 not at all. */
export function nameLevel(c, q) {
  const t = flat(q), ws = t.split(' '), n = flat(c.title), all = ` ${n} ${flat(c.no)} `, tight = flat(c.no).replace(/ /g, '');
  return !t ? 0 : ws.every(w => all.includes(` ${w} `)) ? 4 : n.startsWith(t) ? 3 : ws.every(w => all.includes(' ' + w)) || tight.startsWith(t.replace(/ /g, '')) ? 2 : ws.every(w => all.includes(w)) ? 1 : 0;
}
/** Courses matching what has been typed so far, by name or course ID. The start of the name comes first, then the start of a word, then the list's own order. */
export function findCourses(list, q) {
  if (!flat(q)) return [...list];
  const s = c => (n => n && (flat(c.title).startsWith(flat(q)) ? 3 : Math.min(2, n)))(nameLevel(c, q));
  return list.map(c => ({ c, s: s(c) })).filter(x => x.s).sort((a, b) => b.s - a.s).map(x => x.c);
}

/* ---------- search by credits and by topic ---------- */
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5 }, SHORT = { ai: 'artificial intelligence', ml: 'machine learning', iot: 'internet of things', nlp: 'natural language processing', cfd: 'computational fluid', cad: 'computer aided design', fem: 'finite element' };
const FILLER = /\b(show|me|find|give|any|some|all|the|a|an|i|want|need|please|of|with|for|about|on|in|to|that|is|are|and|or|related|based|like|learn|learning about|courses?|subjects?|electives?|topics?)\b/g;
/** Splits "2 credit HUEL on music" into its credits, type and the words left. */
export function readSearch(q) {
  let credits = null, type = null, t = ' ' + String(q || '').toLowerCase().replace(/[‘’“”"]/g, ' ') + ' ';
  t = t.replace(/\b(\d+|one|two|three|four|five)[\s-]*(?:credits?|creds?|cr|units?)\b/, (_, n) => { credits = COUNT[n] || +n; return ' '; }); if (credits == null) t = t.replace(/\b(?:credits?|creds?|units?)\s*[:=]?\s*(\d)\b/, (_, n) => { credits = +n; return ' '; });
  t = t.replace(/\b(huel|del|opel)s?\b/, (_, k) => { type = k.toUpperCase(); return ' '; });
  const text = t.trim().replace(/\s+/g, ' '), plain = credits != null || type ? flat(text.replace(FILLER, ' ')) : text;
  return { credits, type, text: plain };
}
const LOOSE = new Set(['robot', 'consult', 'quant', 'content', 'structural']); // fine for guessing interests, too wide for a search
const stem = w => (w.length > 5 ? w.replace(/(ies|ing|es|s|e|y)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w), hasAll = (s, ws) => { const x = ` ${flat(s)} `; return ws.every(w => x.includes(' ' + w) && (w.length > 3 || x.includes(` ${w} `))); };
/** Why a course covers a topic, or null. `about` is [intro, [topics], second paragraph]. The strongest evidence comes first. */
export function coversTopic(c, text, about) {
  const t = flat(text).replace(FILLER, ' ').trim(), ws = t.split(/\s+/).filter(Boolean).map(stem); if (!ws.length || t.length < 2) return null;
  const item = (about?.[1] || []).find(x => hasAll(x, ws)); if (item) return { s: 5, why: `Covers ${item}` };
  if (about?.[0] && hasAll(about[0], ws)) return { s: 4, why: about[0] };
  const line = ` ${t} `, tag = (c.tags?.topics || []).find(k => (LEXICON[k] || []).some(w => !LOOSE.has(w) && line.includes(w.startsWith(' ') ? w : ' ' + w)) || (TOPICS[k] && hasAll(TOPICS[k], ws))); if (tag) return { s: 3, why: `Its subject area is ${TOPICS[tag] || tag}` };
  const said = String(about?.[2] || '').split(/(?<=[.!?])\s+/).find(x => !NOT.test(` ${x.toLowerCase()} `) && hasAll(x, ws)); return said ? { s: 2, why: said } : null;
}
/** One search for every box: credits and type narrow the list, then the words are looked up as a name or ID. Only when no course has that name are they read as a topic.
 *  Returns { credits, type, text, by: 'all' | 'name' | 'topic' | 'none', hits: [{ c, why }] }. */
export function searchCourses(list, q, { about = {}, typeOf = () => null, rank = () => 0, named = list } = {}) {
  const r = readSearch(q), pool = list.filter(c => (r.credits == null || c.U === r.credits) && (!r.type || typeOf(c) === r.type)), best = l => l.sort((a, b) => !!typeOf(b.c) - !!typeOf(a.c) || rank(b.c) - rank(a.c)), done = (by, hits) => ({ ...r, by, hits });
  if (!r.text) return r.credits == null && !r.type ? done('none', []) : done('all', best(pool.map(c => ({ c }))));
  const full = SHORT[r.text] || r.text, bare = flat(full.replace(FILLER, ' ')), one = bare.replace(/(\w{3,}[^s\W])s\b/g, '$1'), ok = (c, min, t = full) => nameLevel(c, t) >= min;
  if (!SHORT[r.text] || pool.some(c => ok(c, 2))) for (const t of new Set([full, bare, one])) { const l = t && findCourses(pool, t).filter(c => ok(c, 2, t)); if (l?.length) return done('name', l.map(c => ({ c }))); }
  if (named.some(c => flat(c.title) === flat(full) || (/\d/.test(full) && ok(c, 4)))) return done('none', []); // it is a course's name, just not one in this list
  const hits = full.length < 3 ? [] : pool.map(c => ({ c, ...coversTopic(c, full, about[c.no]) })).filter(x => x.s); if (hits.length) return done('topic', best(hits).sort((a, b) => b.s - a.s));
  const l = findCourses(pool, full); return done(l.length ? 'name' : 'none', l.map(c => ({ c })));
}
