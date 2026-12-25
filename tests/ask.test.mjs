import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js'; import { understand, facts, mentioned } from '../js/ask.js';
const db = E.atSem(JSON.parse(readFileSync(new URL('../data/pilani-2025-26-2.json', import.meta.url))), '2-2'), C = n => db.courses.find(c => c.no === n), code = 'A4', base = db.branches[code].preset.map(C);
const p = { priority: 'balanced', cgpa: 7.4, year: 2, career: 'Core mechanical', strengths: [] }, scored = new Map(db.courses.map(c => [c.no, E.scoreCourse(c, p, [], [])])), pj = E.projectsFor(code, db, p); for (const x of pj) scored.set(x.c.no, x.s);
const ctx = { A: [C('ME F452'), C('HSS F343')], B: [pj[0].c, C('GS F232')], all: db.courses, base, scored, pre: c => E.prereqStatus(c, code, db), type: c => (c.project ? c.type : E.electiveType(c, code, db)), fitA: 79, fitB: 88, score: 1, hoursOf: () => '8 to 9', next: n => 'in 3-' + n };
const now = { want: '', avoid: '', strong: '', taken: [] }, u = t => understand(t, now, ctx);
test('facts about the student', () => {
  const s = t => u(t).set, k = t => u(t).kind;
  assert.equal(s('my CG is 8.2').cgpa, '8.2'); assert.equal(s('I want to work in finance').career, 'Finance'); assert.deepEqual([s('I plan a masters in robotics').plan, s('I plan a masters in robotics').field], ['ms', 'Robotics']);
  assert.match(s('I want to learn coding').want, /coding/i); assert.equal(s('no essays please').avoid, 'essays'); assert.match(s('what if I want robotics').want ?? s('what if I want robotics').career, /robot|electronics|ai/i);
  assert.equal(s('I am good at maths').strong, 'maths'); assert.equal(s('I want an easy semester').goal, 'light'); assert.deepEqual(s('I have already taken professional ethics').taken, ['HSS F343']);
  assert.equal(s('I want to learn robotics').want, 'robotics'); assert.ok(E.readWant('robotics').like.topics.length); assert.deepEqual(u('I like finance but no exams').says, ['you want finance', 'you want to avoid written exams']);
  assert.equal(k('asdf qwer'), 'lost'); assert.equal(k('hello'), 'lost');
});
test('a new wish replaces the old one about the same thing', () => {
  const f = facts('I want coding', { want: 'finance', avoid: 'coding, exams' }).set; assert.match(f.want, /finance/); assert.match(f.want, /coding/i); assert.doesNotMatch(f.avoid, /coding/i); assert.match(f.avoid, /exams/);
  const back = E.readBlanks(f.want, f.avoid, ''); assert.ok(back.like.skills.includes('coding')); assert.ok(back.like.topics.includes('finance')); assert.ok(back.avoid.styles.includes('exams'));
});
test('questions are answered from the data', () => {
  const a = t => { const r = u(t); assert.equal(r.kind, 'answer', t); return r.lines.join(' | '); };
  assert.match(a('When are the exams?'), /14 Mar, morning/); assert.ok(a('which has better past grades').includes(`got ${C('ME F452').past.g}`)); assert.match(a('is professional ethics easy?'), /does not prove a course is easy/); assert.doesNotMatch(a('is professional ethics easy?'), /Composite/);
  assert.match(a('who teaches composite materials?'), new RegExp(C('ME F452').sections[0].instructor)); assert.match(a('any class on friday?'), /Friday/); assert.match(a('prerequisites?'), /professor must agree/); assert.match(a('Why is this better?'), /The other option is the better match/);
  assert.match(a('how many credits'), /3 units/); assert.match(a('can I take it next semester?'), /in 3-|both/); assert.match(a('what is the evaluation split'), /do not have/); assert.match(a('any reviews?'), /do not have student reviews/); assert.match(a('which is better for robotics?'), /link/); assert.match(a('when are the classes of the other option'), /no fixed classes/);
});
test('another course can be asked about and offered', () => { const o = db.courses.find(c => c.humanities && !ctx.A.includes(c) && !ctx.B.includes(c) && E.fits(base, c).ok && E.prereqStatus(c, code, db).state !== 'missing'), r = u(`what if I take ${o.title} instead`); assert.equal(r.swap, o.no); assert.equal(mentioned('ME F219', [], db.courses)[0].no, 'ME F219'); assert.equal(u('can I add ME F219 instead').swap, undefined); });
