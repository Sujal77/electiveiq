// Understands what a student types under the comparison: a question about the courses, or something new about themselves.
// Works on the loaded course data by matching words. No AI and no network, so it can only say what the data says. No DOM.
import * as E from './engine.js';
import { DAY, STYLES } from './taxonomy.js';

const DAYS = { monday: 0, tuesday: 1, wednesday: 2, thursday: 3, friday: 4, saturday: 5 };
const LEAD = /^\s*((hey|hi|ok|okay|also|and|but|please|so|actually|what if|suppose|now|btw)\b[\s,]*)+/i, ASKS = /^(what|which|who|whom|when|where|how|is|are|does|do|did|can|could|will|would|should|why|tell|explain|show|compare|any)\b/i;
const words = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), COMMON = new Set(['introduction', 'and', 'the', 'for', 'with', 'design', 'systems', 'engineering', 'analysis', 'management', 'theory', 'applications', 'methods', 'science', 'study', 'studies', 'course', 'courses', 'project', 'exam', 'exams', 'grading', 'credits']);
const joined = a => (a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

const MON = ' Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** "09/03 AN1" -> "9 Mar, afternoon" */
export const when = x => { const m = /^(\d+)\/(\d+)\s*(FN|AN)?/.exec(x || ''); return m ? `${+m[1]} ${MON[+m[2]]}${m[3] ? `, ${m[3] === 'FN' ? 'morning' : 'afternoon'}` : ''}` : 'not listed'; };
/** Courses named in the text, by code or title. The ones being compared can be named by one distinctive word. */
export function mentioned(text, near, all) {
  const t = ' ' + words(text) + ' ', out = new Set();
  for (const m of text.toUpperCase().matchAll(/\b([A-Z]{2,5})[ -]*(F\d{3})\b/g)) { const c = [...near, ...all].find(x => x.no.split(':')[0] === `${m[1]} ${m[2]}`); if (c) out.add(c); }
  for (const c of near) { const w = words(c.title).split(' ').filter(x => x.length > 4 && !COMMON.has(x)); if (t.includes(` ${words(c.title)} `) || w.filter(x => t.includes(` ${x} `)).length >= Math.min(2, w.length || 9)) out.add(c); }
  if (!out.size) for (const c of all) if (!c.same && words(c.title).length > 6 && t.includes(` ${words(c.title)} `)) out.add(c);
  return [...out];
}
/** New facts about the student -> {set, says}. `now` is their current profile text: {want, avoid, strong, taken, career}. */
export function facts(text, now, near = [], all = []) {
  const set = {}, says = []; let t = String(text).replace(LEAD, '').replace(/[?.!]+$/, '').trim(), m;
  const add = (old, x) => [old, x].filter(s => String(s || '').trim()).join(', ');
  if (/\b(already|have|did|finished|done|taken|completed)\b.*\b(taken|done|did|finished|completed)\b|\balready\b/i.test(t)) {
    const cs = mentioned(t, near, all).filter(c => !c.project); if (cs.length) return { set: { taken: [...new Set([...(now.taken || []), ...cs.map(c => c.no)])] }, says: [`you have already taken ${joined(cs.map(c => c.title))}`] };
  }
  if ((m = /\b(?:cg|cgpa|gpa)\b[^\d]{0,14}(10|\d(?:\.\d+)?)\b/i.exec(t))) { set.cgpa = m[1]; says.push(`your CGPA is ${m[1]}`); t = t.replace(m[0], ' '); }
  if ((m = /\b(ph\.?d|mba|masters?|m\.?s|m\.?tech)\b(?:\s+(?:degree|abroad))?(?:\s+(?:in|on)\s+([a-z &]+?))?(?=[,.;]|\band\b|$)/i.exec(t))) {
    const plan = /ph/i.test(m[1]) ? 'phd' : /mba/i.test(m[1]) ? 'mba' : 'ms', f = m[2]?.trim(); if (f && E.studyTopics(plan, f).main.length) { const name = E.studyTopics(plan, f).names[0] || f; set.plan = plan; set.field = name; says.push(`you plan ${E.studyAs(plan, name)}`); t = t.replace(m[0], ' '); }
  }
  if ((m = /\b(?:i am|i'm|i’m|im|am)?\s*(?:good at|strong (?:in|at)|great at)\s+([^,.;]+?)(?=\s+(?:but|and i)\b|[,.;]|$)/i.exec(t))) { const g = E.readBlanks('', '', m[1]).good; if (g.length) { set.strong = add(now.strong, m[1].trim()); says.push(`you are good at ${m[1].trim()}`); t = t.replace(m[0], ' '); } }
  if ((m = /\b(?:become|work (?:in|as)|career (?:in|as)|job (?:in|as)|intern(?:ship)?s? (?:in|at|as)|placed? in|placements? in|go into|get into)\s+(?:an? )?([^,.;]+?)(?=\s+(?:but|and i)\b|[,.;]|$)/i.exec(t))) { const c = E.careerTopics(m[1]); if (c.names.length) { set.career = c.names[0]; says.push(`you want to work in ${E.low(c.names[0])}`); t = t.replace(m[0], ' '); } }
  const r = E.readWant(t.replace(/\b(not good at|weak (?:in|at)|bad at|poor (?:in|at))\b/gi, 'avoid')), yes = E.wantNames(r.like), no = E.wantNames(r.avoid);
  if (r.goal) { set.goal = r.goal; says.push({ cgpa: 'your CG comes first', light: 'you want an easier semester', skills: 'your career comes first', balanced: 'you want a balanced semester' }[r.goal]); }
  if (yes.length || no.length) { // a new wish replaces an older one about the same thing
    const keep = [...yes, ...no], drop = (s, names) => String(s || '').split(/,/).filter(x => { const a = E.readWant(x), n = [...E.wantNames(a.like), ...E.wantNames(a.avoid)]; return !n.some(k => names.includes(k)); }).map(x => x.trim()).filter(Boolean).join(', ');
    const own = re => { const x = re.exec(t)?.[1]?.replace(/\b(please|too|as well|instead|more|courses?|subjects?|stuff)\b/gi, '').replace(/\s+/g, ' ').trim(); return x && x.length < 40 ? x : ''; }; // keep their own words when the sentence says one thing
    const like = !no.length && own(/\b(?:want|like|love|prefer|enjoy|learn|explore|interested in|into)\b(?: to)?(?: (?:learn|do|explore|study|try|have|get))?(?: about)? (.+)$/i), hate = !yes.length && own(/\b(?:no|avoid|hate|dislike|without|less|fewer|don'?t (?:want|like))\b(?: any)? (.+)$/i);
    if (like) yes.splice(0, yes.length, like); if (hate) no.splice(0, no.length, hate);
    set.want = add(drop(now.want, keep), yes.join(', ')); set.avoid = add(drop(now.avoid, keep), no.join(', '));
    if (yes.length) says.push(`you want ${joined(yes)}`); if (no.length) says.push(`you want to avoid ${joined(no)}`);
  }
  return { set, says };
}

const hoursText = c => { const k = {}; for (const s of c.sections) (k[s.kind] ??= []).push(s); return Object.entries(k).map(([kind, ss]) => { const by = {}; for (const x of ss[0].slots) (by[x.d] ||= []).push(x.h); return `${{ L: 'lecture', T: 'tutorial', P: 'lab' }[kind]} ${Object.entries(by).map(([d, a]) => `${DAY[d]} hour ${a.join(' and ')}`).join(', ')}${ss.length > 1 ? ` (or ${ss.length - 1} other section${ss.length > 2 ? 's' : ''})` : ''}`; }).join('; '); };
/** Answers a question from the data. ctx: {A, B: courses on each side, all, base, scored, pre(c), type(c), fitA, fitB, score: -1|0|1, sem, next}. Returns {lines, swap?} or null. */
export function answer(text, ctx) {
  const { A, B, all, base, scored } = ctx, q = ' ' + words(text) + ' ', near = [...new Set([...A, ...B])], named = mentioned(text, near, all), has = re => re.test(q);
  const side = has(/ (other|second|rival|right) /) && !has(/ (mine|my|yours|first|left|both) /) ? B : has(/ (mine|my option|first|left) /) && !has(/ (other|both) /) ? A : null, cs = named.length ? named : side || near;
  const each = f => cs.map(c => `${c.title}: ${f(c)}`), day = Object.keys(DAYS).find(d => q.includes(` ${d}`)), id = c => c.no.split(':')[0];
  if (has(/ (attendance|syllabus|textbook|handout|book|weightage|evaluation|evaluative|split|review|reviews) /)) return { lines: [`We do not have ${has(/ review/) ? 'student reviews' : 'course handouts'} yet, so we cannot answer that without guessing.`, ...(has(/ (weightage|evaluation|evaluative|split) /) ? each(c => (c.project ? 'your professor grades the work, reports and presentations' : c.tags.styles.length ? `likely ${joined(c.tags.styles.map(s => E.low(STYLES[s])))}, judged from the title only` : 'nothing on record')) : [])] };
  const other = named.find(c => !near.includes(c)); // a course that is not being compared
  if (other && has(/ (instead|replace|swap|take|add|try|switch|if i) /)) { const t = ctx.type(other), f = E.fits(base, other), pre = ctx.pre(other); return !t ? { lines: [`${other.title} is not an elective for your branch.`] } : pre.state === 'missing' ? { lines: [`${other.title} needs ${pre.needs.filter(n => !n.ok).map(n => n.names.map(x => x.t).join(' or ')).join(' and ')} first.`] } : !f.ok ? { lines: [`${other.title} does not fit. ${f.reason}.`] } : { lines: [`${other.title} is ${t === 'HUEL' ? 'a' : t === 'DEL' ? 'a' : 'an'} ${t} that fits with your CDCs. It suits you ${scored.get(other.no).score} out of 100.`], swap: other.no }; }
  if (has(/ (prereq|prereqs|prerequisite|prerequisites|eligible|eligibility|requirement|requirements) /)) return { lines: each(c => { if (c.project) return 'no prerequisite, but a professor must agree'; const p = ctx.pre(c); return { met: `needs ${p.needs.map(n => n.names.map(x => x.t).join(' or ')).join(' and ')}, which you have done`, missing: `needs ${p.needs.filter(n => !n.ok).map(n => n.names.map(x => x.t).join(' or ')).join(' and ')}, which you have not done`, none: 'none', unlisted: 'no entry in the official list', unread: 'not on our list yet, so check the ERP' }[p.state]; }) };
  if (has(/ (exam|exams|midsem|midsems|compre|compres) /) && !has(/ (avoid|without) /)) return { lines: each(c => (c.project ? 'no midsem or compre' : `midsem ${when(c.midsem)}; compre ${when(c.compre)}`)) };
  if (day) { const on = cs.map(c => [c, [...new Set(c.sections.filter(s => s.slots.some(x => x.d === DAYS[day])).map(s => s.kind))]]); return { lines: on.map(([c, k]) => `${c.title}: ${c.project ? 'no fixed classes' : k.length ? `has ${joined(k.map(x => ({ L: 'a lecture', T: 'a tutorial', P: 'a lab' }[x])))} on ${day[0].toUpperCase() + day.slice(1)}` : `nothing on ${day[0].toUpperCase() + day.slice(1)}`}`) }; }
  if (has(/ (who|prof|profs|professor|professors|teach|teaches|taught|faculty|instructor) /)) return { lines: each(c => (c.project ? (c.project.profs.length ? `Prof. ${joined(c.project.profs)} list this area` : 'no professor list loaded for this department') : joined([...new Set(c.sections.map(s => s.instructor).filter(Boolean))].slice(0, 4)) || 'not listed')) };
  if (has(/ (easy|easier|easiest|hard|harder|tough|tougher|difficult|workload|work|light|lighter|heavy|heavier|time|hours|hour) /) && !has(/ (when|slot|timing|timings) /)) return { lines: [...each(c => (c.project ? `${ctx.hoursOf(c) ? ctx.hoursOf(c) + ' hours a week in all, by the student guide' : 'hours are not known'}` : `${(k => Object.values(k).reduce((a, b) => a + b, 0))(c.sections.reduce((k, s) => ({ [s.kind]: s.slots.length, ...k }), {}))} class hours a week, plus study at home, for ${c.U} units`)), 'Nobody has measured how hard these are for us, and a high past grade does not prove a course is easy.'] };
  if (has(/ (grade|grades|grading|graded|marks|average|cutoff|cutoffs|scoring|score|cg|cgpa) /)) return { lines: [...each(c => (c.project ? 'graded by your professor, so no average exists' : c.past?.g ? `the average student got ${c.past.g} last time${c.past.up != null ? `, and an A began ${Math.abs(c.past.up)}% ${c.past.up < 0 ? 'below' : 'above'} the average` : ''} (${c.past.n} semester${c.past.n > 1 ? 's' : ''} on record)` : 'no grading on record')), 'Past grades can change with the professor and the class.'] };
  if (has(/ (credit|credits|unit|units) /)) return { lines: each(c => `${c.U} units, counts as ${ctx.type(c) === 'OPEL' ? 'an' : 'a'} ${ctx.type(c) || 'compulsory course'}`) };
  if (has(/ (next|later|again|odd|even|every) /) && has(/ (sem|semester|year|later|again) /)) return { lines: each(c => (c.project || c.both ? `runs in both semesters, so you can also take it in ${ctx.next(1)}` : `ran in one semester a year in our timetables, so the next chance is likely ${ctx.next(2)}`)) };
  if (has(/ (when|slot|slots|timing|timings|class|classes|timetable|schedule) /)) return { lines: each(c => (c.project ? 'no fixed classes. You agree times with your professor' : hoursText(c))) };
  const topics = E.careerTopics(text).main; // "which is better for robotics?"
  if (topics.length && !named.length) { const link = c => c.tags.topics.filter(x => topics.includes(x)).length, rate = s => s.reduce((a, c) => a + link(c), 0), a = rate(A), b = rate(B); return { lines: [a === b ? (a ? 'Both options link to that about equally.' : 'Neither option has a clear link to that.') : `${a > b ? 'Yours' : 'The other option'} has the closer link to that.`, ...near.filter(link).map(c => `${c.title} covers ${joined(c.tags.topics.filter(x => topics.includes(x)).map(x => E.wantNames({ topics: [x], skills: [], styles: [] })[0]))}.`), 'To rank by it, type “I want” and the subject.'] }; }
  if (named.length || has(/ (why|better|best|recommend|suggest|choose|pick|prefer|difference|should|suit|suits|which|good|worth) /)) return { lines: [...(named.length ? [] : [ctx.score ? `${ctx.score < 0 ? 'Yours' : 'The other option'} is the better match for what you told us: it suits you ${ctx.score < 0 ? ctx.fitA : ctx.fitB} out of 100 against ${ctx.score < 0 ? ctx.fitB : ctx.fitA}, and the rest is weighed by your priorities.` : 'They come out about equal for what you told us.']), ...each(c => { const s = scored.get(c.no); return [s.why[0]?.t, s.watch[0] && `But: ${E.low(s.watch[0])}`].filter(Boolean).join('. ') || 'no strong link to what you told us'; })] };
  return null;
}
/** Decides what was typed. {kind: 'info', set, says} | {kind: 'answer', lines, swap} | {kind: 'lost'} */
export function understand(text, now, ctx) {
  const near = [...ctx.A, ...ctx.B], asks = (ASKS.test(text.replace(/^\s*((hey|hi|ok|okay|also|and|but|so)\b[\s,]*)+/i, '')) || /\?\s*$/.test(text)) && !/^\s*(what if|suppose)\s+(i|my)\b(?!.*\b(take|add|swap|replace)\b)/i.test(text);
  if (asks) { const a = answer(text, ctx); if (a) return { kind: 'answer', ...a }; }
  const f = facts(text, now, near, ctx.all); if (f.says.length && !asks) return { kind: 'info', ...f };
  const a = answer(text, ctx); return a ? { kind: 'answer', ...a } : { kind: 'lost' };
}
