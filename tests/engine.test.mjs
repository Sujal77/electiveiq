import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js'; import { parseSlots, parseAny } from '../js/importer.js'; import { TOPICS, SKILLS, STYLES } from '../js/taxonomy.js';
const db = JSON.parse(readFileSync(new URL('../data/pilani-2026-27-2.json', import.meta.url)));
const C = n => db.courses.find(c => c.no === n), me = db.branches.A4.preset.map(C);
const P = { cgpa: 7.6, priority: 'balanced', interests: ['psychology', 'simulation'], strengths: ['quant'], weaknesses: ['writing'], styles: ['exams'], workload: 'moderate', sop: 'CFD of turbulent flows', career: 'product manager', grades: [], maxUnits: 28 };
const setup = p => { const s = new Map(db.courses.map(c => [c.no, E.scoreCourse(c, p, [])])), t = { DEL: [], HUEL: [], OPEL: [] }; for (const c of db.courses) { const k = E.electiveType(c, 'A4', db); if (k) t[k].push(c); } return [s, t]; };
test('slot notation', () => { assert.deepEqual(parseSlots('M W 5 Th 10'), [{ d: 0, h: 5 }, { d: 2, h: 5 }, { d: 3, h: 10 }]); assert.equal(parseSlots('T Th F 4').length, 3); assert.equal(parseSlots('T 1 2 Th 7 8').length, 4); });
test('every tag exists in the taxonomy', () => { for (const c of db.courses) { c.tags.topics.forEach(t => assert.ok(TOPICS[t], c.no + t)); c.tags.skills.forEach(t => assert.ok(SKILLS[t], c.no + t)); c.tags.styles.forEach(t => assert.ok(STYLES[t], c.no + t)); } });
test('class hours agree with lecture credits', () => { for (const c of db.courses) if (c.L) for (const s of c.sections.filter(s => s.kind === 'L')) assert.ok(s.slots.length === c.L || c.no === 'PHA F215' || s.slots.length === c.L + (c.P || 0), `${c.no} ${s.id}: ${s.slots.length} hours, ${c.L} lecture units`); });
test('Mechanical core fits on its own', () => assert.ok(E.solve(me).ok));
test('CS core fits on its own', () => assert.ok(E.solve(db.branches.A7.preset.map(C)).ok));
test('solver never returns an overlap', () => { const [s, t] = setup(P); for (const x of E.generateCombos({ DEL: 1, HUEL: 1, OPEL: 0 }, t, s, P, me).combos) { const seen = new Set(); for (const k of x.timetable.picks) for (const q of k.section.slots) { const id = q.d + '-' + q.h; assert.ok(!seen.has(id), id); seen.add(id); } } });
test('known clashes are caught', () => { assert.equal(E.fits(me, C('ME F441')).ok, false); assert.equal(E.fits(me, C('ME F434')).ok, false); assert.ok(E.fits(me, C('HSS F323')).ok); });
test('switches ECON lecture when an elective needs its hour', () => { const need = db.courses.find(c => c.sections.length === 1 && c.sections[0].slots.some(q => q.h === 7) && c.no === 'ME F485'), r = E.fits(me, need); assert.ok(r.ok); assert.equal(r.picks.find(x => x.no === 'ECON F211' && x.kind === 'L').section.id, 'L2'); });
test('all three patterns give valid combinations', () => { const [s, t] = setup(P); for (const pat of [{ DEL: 1, HUEL: 2, OPEL: 0 }, { DEL: 1, HUEL: 1, OPEL: 1 }, { DEL: 2, HUEL: 1, OPEL: 0 }]) { const t0 = Date.now(), r = E.generateCombos(pat, t, s, P, me); console.log(JSON.stringify(pat), r.combos.length, Date.now() - t0 + 'ms', r.combos.slice(0, 2).map(x => x.score + ':' + x.courses.map(c => c.no).join('+')), r.overUnits, r.short, r.have); for (const x of r.combos) assert.ok(x.ok); } });
test('two students get different advice', () => { const top = p => { const [s, t] = setup(p); return t.HUEL.sort((a, b) => s.get(b.no).score - s.get(a.no).score)[0].no; }; assert.notEqual(top(P), top({ ...P, interests: ['film'], strengths: ['creative'], weaknesses: ['quant'], styles: ['projects'] })); });
test('priority changes ranking', () => { const a = E.scoreCourse(C('ME F485'), { ...P, priority: 'research' }).score, b = E.scoreCourse(C('ME F485'), { ...P, priority: 'light' }).score; assert.ok(a > b, a + ' ' + b); });
test('missing grading data is left out, not guessed', () => { const bare = { ...C('HSS F323'), past: undefined }; const r = E.scoreCourse(bare, P, [{ grade: 'A' }]); assert.equal(r.factors.grading, null); assert.equal(E.scoreCourse(bare, P, Array(5).fill({ grade: 'A' })).factors.grading, 1); });
test('goal text is read as topics', () => { assert.ok(E.topicsFromText('Fatigue testing of composites').includes('materials')); assert.ok(E.topicsFromText('CFD').includes('fluids')); assert.ok(!E.topicsFromText('maintain').includes('ai')); });
test('import reports bad lines', () => { const r = parseAny('GS F999|X|3 - 3|L1|Y|1|M W F 4|a|b\nrubbish'); assert.equal(r.courses.length, 1); assert.equal(r.errors.length, 1); });
import { CAREERS } from '../js/taxonomy.js';
test('career paths use known topics and are recognised by name', () => { for (const c of CAREERS) { [...c.main, ...c.also].forEach(t => assert.ok(TOPICS[t], t)); assert.ok(E.careerTopics(c.name).names.includes(c.name), c.name); } assert.ok(E.careerTopics('I want to be an SDE').main.includes('software')); assert.equal(E.careerTopics('xyz').main.length, 0); });
test('a career path changes all three picks', () => { const pick = career => { const p = { priority: 'balanced', cgpa: 7.5, career }; const [s, t] = setup(p); return E.generateCombos({ DEL: 1, HUEL: 1, OPEL: 1 }, t, s, p, me, {}, 1).combos[0]; }; const seen = CAREERS.map(c => { const k = pick(c.name); assert.ok(k.ok, c.name); console.log(c.name, k.courses.map(x => x.title).join(' | ')); return k.courses.map(x => x.no).join(); }); assert.ok(new Set(seen).size >= 6, 'too similar: ' + new Set(seen).size); });
test('a lower CGPA favours lighter courses', () => { const f = cgpa => E.scoreCourse(C('CS F213'), { priority: 'balanced', cgpa }, []).factors.workload; assert.ok(f(5.5) < f(9)); assert.equal(E.cgpaShift(''), 0); });
test('every branch: CDCs exist, fit together, and leave a pick of each type', () => { const p = { priority: 'balanced', cgpa: 7.5, career: 'Consulting' }; for (const code in db.branches) { const base = db.branches[code].preset.map(C); assert.ok(base.every(Boolean), code + ' missing course'); assert.ok(E.solve(base).ok, code + ' core clashes: ' + JSON.stringify(E.pairClashes(base))); assert.deepEqual(E.examClashes(base), [], code); const s = new Map(db.courses.map(c => [c.no, E.scoreCourse(c, p, [])])), t = { DEL: [], HUEL: [], OPEL: [] }; for (const c of db.courses) { const k = E.electiveType(c, code, db); if (k) t[k].push(c); } const n = Object.fromEntries(Object.entries(t).map(([k, a]) => [k, a.filter(c => E.fits(base, c).ok).length])); const pat = { DEL: n.DEL ? 1 : 0, HUEL: 1, OPEL: 1 }; const g = E.generateCombos(pat, t, s, p, base, {}, 1).combos[0]; console.log(code, JSON.stringify(n), g?.units, g?.courses.map(c => c.no).join(' + ')); assert.ok(g?.ok, code); } });
test('branch code from a code, a dual code or a full ID', () => { for (const [a, b] of [['a4', 'A4'], ['B4A7', 'B4'], ['2025A7PS0001P', 'A7'], ['2025B3A7PS0001P', 'B3'], [' aa ', 'AA'], ['Z9', null], ['', null], ['A', null], ['A47', 'A4']]) assert.equal(E.branchOf(a, db), b, a); });
test('no class is offered twice under two codes', () => { for (const code in db.branches) { const on = db.courses.filter(c => E.electiveType(c, code, db)).map(c => c.same || c.no); assert.equal(new Set(on).size, on.length, code); } });
test('prerequisites are judged from first year and 2-1 CDCs', () => {
  const s = (n, b, now) => E.prereqStatus(C(n), b, db, now).state;
  for (const [n, b, x] of [['MATH F424', 'A4', 'met'], ['AN F312', 'A4', 'met'], ['AN F312', 'AB', 'met'], ['PHY F412', 'B5', 'missing'], ['CS F342', 'A3', 'missing'], ['BITS F316', 'A4', 'met'], ['CS F426', 'A7', 'missing'], ['CHE F315', 'A1', 'missing'], ['ECON F242', 'A4', 'missing'], ['ECON F242', 'B3', 'met'], ['EEE F419', 'AA', 'met'], ['EEE F438', 'A3', 'missing'], ['ECON F354', 'A4', 'none'], ['ME F424', 'A4', 'unlisted'], ['CHE F413', 'A1', 'missing'], ['INSTR F424', 'A8', 'missing'], ['CS F211', 'B4', 'met']]) assert.equal(s(n, b), x, n + ' ' + b);
  const p = db.branches.A4.preset, no = p.filter(n => n !== 'ECON F211');
  assert.equal(s('ECON F242', 'A4', no), 'met', 'removed because it is finished'); assert.equal(s('ECON F242', 'A4', [...no, 'MGTS F211']), 'missing', 'only swapped');
});
test('every branch still gets three picks once prerequisites count', () => { for (const code in db.branches) { const base = db.branches[code].preset.map(C), n = { DEL: 0, HUEL: 0, OPEL: 0 }, was = { ...n }; for (const c of db.courses) { const k = E.electiveType(c, code, db); if (!k || !E.fits(base, c).ok) continue; was[k]++; if (E.prereqStatus(c, code, db).state !== 'missing') n[k]++; } console.log(code, 'before', JSON.stringify(was), 'after', JSON.stringify(n)); assert.ok(n.HUEL && n.OPEL, code); } });
test('every need has a readable title', () => { for (const c of db.courses) for (const n of E.prereqStatus(c, 'A4', db).needs) assert.ok(n.names.length && n.names.every(x => x.t), c.no); });
test('exams on one day are shown and allowed, exams at one time are not', () => {
  const mk = (no, midsem, compre) => ({ ...C('HSS F323'), no, midsem, compre, sections: [] }), a = mk('A F1', '09/03 AN1', '04/05 FN'), b = mk('B F1', '10/03 AN1', '04/05 AN'), c = mk('C F1', '11/03 AN1', '04/05 FN');
  assert.deepEqual(E.sameDay(b, [a, b]).map(d => [d.kind, d.with[0].no]), [['compre', 'A F1']]); assert.ok(E.fits([a], b).ok); assert.equal(E.sameDay(c, [a]).length, 0); assert.equal(E.fits([a], c).ok, false);
  const sp = career => { const s = new Map([[b.no, { ...E.scoreCourse(b, P, []) }]]); s.get(b.no).factors = { ...s.get(b.no).factors, career }; return E.scoreCombo([b], s, P, [a]).parts.spacing; };
  assert.equal(sp(.9), 1); assert.ok(sp(.2) < sp(.6));
});
test('what matters most changes the picks', () => {
  const pick = p => { const [s, t] = setup(p); return E.generateCombos({ DEL: 1, HUEL: 1, OPEL: 1 }, t, s, p, me, {}, 1).combos[0].courses.map(c => c.no); }, b = { cgpa: 6.8, career: 'Finance' };
  const w = pick({ ...b, priority: 'cgpa', strengths: ['writing'] }), q = pick({ ...b, priority: 'cgpa', strengths: ['quant'] }), c = pick({ ...b, priority: 'skills', strengths: [] }), l = pick({ ...b, priority: 'light', strengths: ['reading'] });
  assert.ok(new Set([w, q, c, l].map(String)).size >= 3); assert.notDeepEqual(w, q); assert.ok(w.some(n => C(n).tags.skills.includes('writing')));
  const s = g => E.scoreCourse({ ...C('HSS F323'), past: { g, up: 20, n: 3 } }, { ...b, priority: 'cgpa', strengths: ['reading'] }, []);
  assert.ok(s('A').score > s('C').score, 'real grade data counts'); assert.ok(!E.scoreCourse({ ...C('HSS F323'), past: undefined }, { ...b, priority: 'cgpa' }, []).why.some(w => w.f === 'grading'), 'no data, no claim');
});
test('past grading: kinder courses score higher, small samples and gaps are handled', () => {
  const g = n => E.scoreCourse(C(n), { priority: 'cgpa', cgpa: 7, strengths: ['reading'] }, []).factors.grading;
  assert.ok(g('GS F245') > g('GS F333')); assert.ok(g('GS F241') > g('GS F333')); assert.ok(g('HSS F334') > g('GS F333')); assert.ok(g('BIO F315') < .25); assert.equal(g('HSS F340'), null);
  assert.ok(db.courses.filter(c => c.humanities && c.past).length >= 28); assert.deepEqual(C('INSTR F424').past, C('EEE F424').past);
});
test('projects: own department is a DEL, tags are known, and they never clash', () => {
  const p = c => ({ priority: 'skills', cgpa: 7.5, career: c, strengths: [] }), top = (b, c) => E.projectsFor(b, db, p(c))[0].c;
  for (const a of db.projects.areas) { a.topics.forEach(t => assert.ok(TOPICS[t], a.id + t)); a.skills.forEach(t => assert.ok(SKILLS[t], a.id + t)); }
  assert.equal(new Set(db.projects.areas.map(a => a.dept + a.id)).size, db.projects.areas.length);
  for (const [b, c, dept, type] of [['A4', 'Core mechanical', 'ME', 'DEL'], ['AB', 'Core mechanical', 'ME', 'DEL'], ['A4', 'AI and data science', 'CS', 'OPEL'], ['A7', 'AI and data science', 'CS', 'DEL'], ['A8', 'Electronics and chips', 'EEE', 'DEL'], ['A4', 'Finance', 'ECON', 'OPEL']]) { const x = top(b, c); console.log(b, c, x.no, x.title); assert.equal(x.dept, dept, b + c); assert.equal(x.type, type); }
  assert.ok(top('A8', 'Electronics and chips').no.startsWith('INSTR F266')); assert.ok(top('AB', 'Core mechanical').no.startsWith('MF F266'));
  assert.ok(E.fits(me, top('A4', 'Finance')).ok); assert.equal(E.sameDay(top('A4', 'Finance'), me).length, 0);
  assert.ok(E.projectsFor('A1', db, p('Consulting')).some(x => x.c.type === 'DEL'));
});
test('even and odd semesters are told apart', () => {
  assert.ok(C('GS F243').both); assert.ok(C('ECON F354').both); assert.ok(!C('GS F231').both); assert.ok(!C('ME F485').both); assert.ok(C('BITS F464').both); assert.deepEqual(C('INSTR F244').both, C('EEE F244').both);
  const only = new Map(db.other.only); assert.ok(only.has('CS F415')); const last = db.last.only.map(x => x[0]); assert.ok(last.includes('ME F452')); assert.ok(!last.includes('GS F232'), 'still in the odd timetable'); for (const n of last) assert.ok(!C(n), n); for (const n of only.keys()) assert.ok(!C(n), n);
  console.log('both', db.courses.filter(c => c.both).length, 'odd only', only.size);
});
test('official lists: some courses of other departments are DELs', () => {
  for (const [b, n] of [['A1', 'BITS F418'], ['A4', 'AN F312'], ['A4', 'MF F421'], ['A4', 'BITS F441'], ['A7', 'BITS F452'], ['A3', 'CS F213'], ['A8', 'CS F213'], ['AA', 'CS F213'], ['A7', 'MATH F231'], ['AB', 'ME F424'], ['B3', 'MATH F424'], ['B5', 'MATH F424'], ['A4', 'EEE F242']]) assert.equal(E.electiveType(C(n), b, db), 'DEL', b + ' ' + n);
  assert.equal(E.electiveType(C('MF F318'), 'A4', db), 'OPEL'); assert.equal(E.electiveType(C('BITS F418'), 'A4', db), 'OPEL'); assert.equal(E.electiveType(C('MF F319'), 'A4', db), null, 'the same class as MF F421'); assert.equal(E.electiveType(C('MF F421'), 'AB', db), null, 'their own CDC under another code');
});
import { FIELDS, MBA_FIELDS, COMMON } from '../js/taxonomy.js';
test('career paths and fields: known topics, no repeats, each found by name', () => {
  for (const l of [CAREERS, FIELDS, MBA_FIELDS]) { assert.equal(new Set(l.map(x => x.name)).size, l.length); for (const c of l) [...c.main, ...c.also].forEach(t => assert.ok(TOPICS[t], c.name + ' ' + t)); }
  assert.ok(CAREERS.length >= 30); COMMON.forEach(n => assert.ok(CAREERS.some(c => c.name === n), n));
  assert.deepEqual(E.careerTopics('Automotive and EV').names, ['Automotive and EV']); assert.ok(E.careerTopics('Energy and aerospace').main.includes('fluids'), 'older saved names still work');
  assert.equal(E.studyAs('ms', 'Robotics'), 'a masters in robotics'); assert.equal(E.studyAs('phd', 'AI and machine learning'), 'a PhD in AI and machine learning'); assert.equal(E.studyTopics('', 'Robotics').main.length, 0); assert.ok(E.studyTopics('ms', 'quantum').main.includes('physics'));
});
test('own words: goals, likes and things to avoid', () => {
  const r = E.readWant;
  assert.equal(r('I want good grades').goal, 'cgpa'); assert.equal(r('something chill, less work').goal, 'light'); assert.equal(r('help in placements').goal, 'skills'); assert.equal(r('xyz').goal, null);
  assert.deepEqual(r('learn coding, no essays').like.skills, ['coding']); assert.deepEqual(r('learn coding, no essays').avoid.skills, ['writing']);
  assert.deepEqual(r('no coding and exams').avoid.styles, ['exams']); const m = r('no exams and learn AI'); assert.ok(m.like.topics.includes('ai')); assert.ok(!m.avoid.topics.includes('ai')); assert.deepEqual(m.avoid.styles, ['exams']);
  assert.ok(r("I don't like coding but love psychology").like.topics.includes('psychology')); assert.ok(r("I don’t like coding but love psychology").avoid.skills.includes('coding'));
  assert.equal(r('slight flight').goal, null);
});
test('further studies and own words change the picks', () => {
  const pick = x => { const p = { priority: 'balanced', cgpa: 7.5, career: 'Consulting', ...x }, [s, t] = setup(p); return E.generateCombos({ DEL: 1, HUEL: 1, OPEL: 1 }, t, s, p, me, {}, 1).combos[0].courses; }, k = x => pick(x).map(c => c.no).join();
  const base = k({}), ms = k({ study: { plan: 'ms', field: 'Aerospace' } }), mba = k({ study: { plan: 'mba', field: 'Finance' } }), w = pick({ want: E.readWant('psychology') });
  console.log({ base, ms, mba, w: w.map(c => c.no).join() }); assert.notEqual(base, ms); assert.notEqual(ms, mba); assert.ok(w.some(c => c.tags.topics.includes('psychology')));
  assert.ok(!pick({ career: 'Journalism and writing', want: E.readWant('no writing') }).some(c => c.tags.skills.includes('writing') && c.humanities));
  const s = E.scoreCourse(C('HSS F323'), { priority: 'balanced', cgpa: 7, career: '' }, []); assert.ok(s.factors.study == null && s.factors.want == null, 'nothing asked, nothing scored');
});
test('fill in the blanks: learn, avoid and good at', () => {
  const r = E.readBlanks('finance and coding', 'essays, no exams', 'physics');
  assert.ok(r.like.topics.includes('finance') && r.like.skills.includes('coding')); assert.ok(r.avoid.skills.includes('writing') && r.avoid.styles.includes('exams')); assert.deepEqual(r.good, ['quant']);
  assert.equal(E.readBlanks('', 'heavy courses').goal, 'light'); assert.equal(E.readBlanks('', 'coding').goal, null);
  const c = E.readBlanks('coding', 'coding'); assert.deepEqual(c.like.skills, []); assert.deepEqual(E.readBlanks('', '', '').good, []);
});

const at = sem => E.atSem(db, sem);
const world = (code, sem, x = {}) => {
  const d = at(sem), b = d.branches[code], base = b.preset.map(n => d.courses.find(c => c.no === n)), p = { priority: 'balanced', cgpa: 7.5, year: +sem[0], career: 'Consulting', strengths: [], ...x };
  const scored = new Map(d.courses.map(c => [c.no, E.scoreCourse(c, p, [], [])])), by = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of d.courses) { const t = E.electiveType(c, code, d); if (t && E.prereqStatus(c, code, d).state !== 'missing' && E.fits(base, c).ok) by[t].push(c); }
  const pj = E.projectsFor(code, d, p); for (const y of pj) scored.set(y.c.no, y.s);
  return { d, b, base, p, scored, by, projects: pj.map(y => y.c), plan: E.creditPlan(b, d, sem, { h: +sem[0] > 2 ? 6 : 3 }), cap: 25 - b.untimed.reduce((n, y) => n + d.units[y], 0) };
};
test('every branch in every semester: CDCs fit, and there is a mix within 25 units', () => {
  assert.deepEqual(E.OPEN, ['2-2', '3-2', '4-2'], 'no semester whose new timetable isn’t out');
  for (const code in db.branches) for (const sem of E.OPEN) {
    const w = world(code, sem); assert.ok(w.base.every(Boolean)); assert.ok(E.solve(w.base).ok, code + sem); const printed = E.examClashes(w.base).map(e => e.a + ' ' + e.b); assert.ok(printed.every(x => (code + sem === 'A43-2' && x === 'ME F318 ME F341')), code + sem + printed); /* printed that way in the tentative timetable of 23 December 2026 */
    const l = E.mixes({ ...w, project: 'maybe' }); assert.ok(l.length, code + ' ' + sem);
    for (const m of l) { assert.ok(m.units <= w.cap, code + sem + m.key); assert.ok(E.solve([...w.base, ...m.courses]).ok); assert.equal(E.examClashes([...w.base, ...m.courses]).length, printed.length); assert.ok(m.courses.filter(c => c.project).length <= 1); assert.equal(m.project, m.courses.some(c => c.project)); }
    assert.ok(l.some(m => m.project)); assert.ok(E.mixes({ ...w, project: 'yes' }).every(m => m.project));
    assert.ok(E.mixes({ ...w, project: 'no' }).every(m => !m.project));
    const own = new Set(Object.values(w.b.sem).flat()); for (const t in w.by) assert.ok(w.by[t].every(c => !own.has(c.no)), 'a CDC is never an elective');
  }
});
const dualDb = E.withDuals(db), dat = sem => E.atSem(dualDb, sem), DUALS = Object.keys(dualDb.branches).filter(k => dualDb.branches[k].dual);
test('dual degrees: 60 charts, CDCs that fit in the timetable, and the credits of the official charts', () => {
  assert.equal(DUALS.length, 60); assert.equal(E.branchOf('2025B4A7PS0001P', dualDb), 'B4A7'); assert.equal(E.branchOf('b3a3', dualDb), 'B3A3'); assert.equal(E.branchOf('2025B4PS0001P', dualDb), 'B4');
  // Read off pages 59, 62 and 36 of Details of Programmes.
  const S = (k, s) => [...dualDb.branches[k].sem[s]].sort().join();
  assert.equal(S('B4A4', '3-1'), 'MATH F311,MATH F312,MATH F313,ME F211,ME F212,ME F216,ME F217'); assert.equal(S('B4A4', '4-2'), 'ME F318,ME F319,ME F320,ME F341'); assert.equal(S('B4A7', '3-1'), 'CS F213,CS F214,CS F215,MATH F311,MATH F312,MATH F313'); assert.equal(S('B2A1', '3-1'), 'CHE F211,CHE F212,CHE F213,CHEM F311,CHEM F312,CHEM F313'); assert.ok(S('B5A3', '4-2').includes('PHY F344'));
  for (const k of DUALS) {
    const b = dualDb.branches[k], all = Object.values(b.sem).flat(); assert.equal(new Set(all).size, all.length, k + ' lists a course twice');
    const a = E.creditPlan(b, dualDb, '2-1', {}), [m, e] = b.dual.map(x => dualDb.branches[x].need.d); assert.ok(a.total >= (k === 'B4AD' ? 188 : 193) && a.total <= 206, k + a.total); assert.deepEqual(a.electives, { h: 8, d: m, e, o: 0 }); assert.equal(a.sems, 7);
    for (const sem of E.OPEN) {
      const d = dat(sem), x = d.branches[k], base = x.preset.map(n => d.courses.find(c => c.no === n)); assert.ok(E.solve(base).ok, k + sem); assert.ok([...x.preset, ...x.untimed].reduce((n, y) => n + d.units[y], 0) <= 25, k + sem);
      assert.ok(E.examClashes(base).every(e => k.endsWith('A4') && sem === '4-2' && e.a === 'ME F318'), k + sem);
      if (sem === '3-2' && b.held) { assert.ok(!E.solve([...base, d.courses.find(c => c.no === b.held[0])]).ok, 'left out only while it clashes'); assert.match(x.note, /Biophysics/); }
      const on = d.courses.filter(c => E.electiveType(c, k, d)); assert.equal(new Set(on.map(c => c.same || c.no)).size, on.length, k + sem); assert.ok(on.every(c => !all.includes(c.no)));
    }
  }
  const t = (k, n) => E.electiveType(dat('4-2').courses.find(c => c.no === n), k, dat('4-2')); assert.equal(t('B4A7', 'CS F425') ?? 'DEL', 'DEL');
});
test('minors: 23, with real courses, and your own CDCs recognised', () => {
  assert.equal(db.minors.list.length, 23); for (const sem of E.OPEN) for (const k of ['A4', 'A7', 'B5', 'B4A7', undefined]) { const l = E.minorsFor(dat(sem), k, null); assert.equal(l.length, 23); assert.ok(l.some(m => m.can)); assert.ok(l.every(m => m.mine <= 2 && m.core.length <= 4)); }
  const g = (k, n) => E.minorsFor(dat('2-2'), k, null).find(m => m.name === n); assert.ok(g('A7', 'Computing and Intelligence').own); assert.ok(g('B5', 'Physics').own); assert.ok(!g('A4', 'Physics').own); assert.equal(g('A3', 'Robotics and Automation').core[1].at, 'cdc'); assert.ok(!g('A4', 'Aeronautics').can);
});
test('mixes cover two DELs, two OPELs and three HUELs', () => { const k = new Set(E.mixes({ ...world('A4', '3-2'), plan: null, project: 'no' }).map(m => m.key)); for (const x of ['200', '002', '030', '111']) assert.ok(k.has(x), x + ' of ' + [...k]); });
test('credits left', () => {
  const p = (c, s, d) => E.creditPlan(at(s).branches[c], at(s), s, d);
  for (const c in db.branches) { const a = p(c, '2-1', {}); assert.ok(a.total >= 143 && a.total <= 152, c + a.total); assert.deepEqual(a.electives, { h: 8, d: db.branches[c].need.d, e: 0, o: 15 }); }
  // Printed under each chart of the Academic Bulletin 2025-26.
  for (const [c, d] of Object.entries({ A1: 15, A2: 12, A4: 12, A5: 12, A7: 12, AD: 12, B1: 15, B2: 12, B3: 18, B4: 15, B5: 15, B7: 15 })) assert.equal(db.branches[c].need.d, d, c);
  const a = p('A4', '2-2', { h: '3', d: '', o: 0 }); assert.ok(a.known); assert.deepEqual(a.electives, { h: 5, d: 12, e: 0, o: 15 }); assert.equal(a.credits, 32); assert.equal(a.cdc, 19 + 10 + 12);
  assert.ok(!p('A4', '2-2', null).known, 'nothing is assumed'); assert.equal(E.laterLoad(p('A4', '2-2', null), []), null);
  assert.deepEqual(p('A4', '3-1', { h: 15, d: 12 }).electives, { h: 0, d: 0, e: 0, o: 9 }, 'extra HUELs count as open electives'); assert.equal(p('A4', '3-1', { h: 9 }).electives.o, 15, 'one credit over is not a course');
});
test('what matters most changes which mix wins', () => { const w = x => E.mixes({ ...world('A4', '3-2', x), project: 'no' })[0]; const l = w({ priority: 'light', strengths: ['quant'] }), s = w({ priority: 'skills', career: 'Finance' }); console.log(l.key, l.units, s.key, s.units); assert.ok(l.units <= s.units); });
test('official DELs, own CDCs and prerequisites in third year', () => {
  const d = at('3-2'), t = (n, b) => E.electiveType(d.courses.find(c => c.no === n), b, d), st = (n, b, q = d) => E.prereqStatus(q.courses.find(c => c.no === n), b, q).state;
  assert.equal(t('BITS F464', 'A7'), 'DEL'); assert.equal(t('BITS F464', 'A4'), 'OPEL'); assert.equal(t('CS F364', 'B4'), 'DEL', 'on the Mathematics list'); assert.equal(t('CS F364', 'B4A7'), null, 'a CDC of the second degree'); assert.equal(t('CS F364', 'A7'), null);
  assert.equal(st('EEE F216', 'A4', at('2-2')), 'missing', 'needs Electronic Devices'); assert.equal(st('EEE F216', 'AA', at('2-2')), 'met'); assert.equal(st('CHE F424', 'A4'), 'met', 'any branch’s Fluid Mechanics');
});
const topicWords = E.topicIndex(JSON.parse(readFileSync(new URL('../data/about.json', import.meta.url))).words), deptOf = (t, b = 'A4') => E.topicDept(t, topicWords, E.projectHome(db.branches[b]));
test('the department follows the topic the student types, and is left to them when it is not clear', () => {
  for (const [k, list] of Object.entries({ PHY: 'theory of relativity|black holes|quantum mechanics|string theory', ME: 'fatigue of 3D-printed parts|wind turbine blades|CFD of a car', CS: 'llm chatbot|sentiment analysis of tweets', EEE: 'arduino weather station|vlsi chip design', CHE: 'distillation column', CE: 'earthquake resistant buildings', BIO: 'crispr gene editing', CHEM: 'organic synthesis', ECON: 'impact of UPI on shops', MATH: 'graph theory|differential equations', PHA: 'herbal medicine', HSS: 'dating the Mahabharata|Indian history|women in politics', MGTS: 'digital marketing for small shops' })) for (const t of list.split('|')) assert.equal(deptOf(t), k, t);
  for (const t of ['', 'my project', 'something', 'zzzz qqqq', 'theory', 'cryptography']) assert.equal(deptOf(t), null, t);
  assert.equal(deptOf('cryptography', 'A7'), 'CS', 'their own department wins a close call'); assert.equal(Object.keys(db.projects.depts).length, 14); for (const k in db.projects.depts) assert.ok(db.projects.depts[k].url, k);
});
test('projects: own topic and what a student wants to explore', () => {
  const p = x => ({ priority: 'balanced', cgpa: 7.5, career: 'Finance', strengths: [], ...x }), top = (t, b = 'A4') => E.projectsFor(b, db, p({ explore: t }))[0];
  for (const [t, dept, re] of [['batteries', 'ME', /energy storage/i], ['computer vision', 'CS', /vision/i], ['astronomy', 'PHY', /astro/i], ['cancer', 'BIO', /cancer/i], ['fatigue testing', 'ME', /fatigue/i], ['3d printing', 'ME', /additive/i], ['drones', 'ME', /./], ['robots', 'ME', /design/i], ['stock trading', 'ECON', /./], ['chatbots', 'CS', /language/i]]) { const x = top(t); console.log(t, x.c.no, x.c.title, x.wish.toFixed(2)); assert.match(x.c.title, re, t); if (dept) assert.equal(x.c.dept, dept, t); assert.ok(x.wish > .15, t); }
  assert.ok(!(top('zzzz qqqq').wish > .15));
  const own = (title, x = {}, b = 'A4') => { const l = E.projectsFor(b, db, p({ topic: { title, dept: deptOf(title, b), ...x } })); assert.equal(l.length, 1); return l[0].c; };
  const a = own('fatigue life of composite blades'); assert.equal(a.no, 'ME F266:own'); assert.equal(a.type, 'DEL'); assert.ok(a.project.profs.length); assert.equal(a.title, 'Fatigue life of composite blades');
  assert.equal(own('neural networks for images').type, 'OPEL'); assert.equal(own('anything', { dept: 'PHY' }).type, 'OPEL'); assert.equal(own('dating the Ramayana').type, 'HUEL', 'HSS F266 is on the list of humanities electives'); assert.equal(own('x', { dept: 'GS' }).no, 'GS F266:own'); assert.equal(own('x', { dept: 'GS' }).type, 'OPEL'); assert.ok(!/F266/.test(own('x', { dept: 'MGTS' }).no), 'no number we haven’t seen');
  for (const t of ['dating the Mahabharata', 'x']) assert.ok(E.projectsFor('A4', db, p({ topic: { title: t, dept: 'HSS' } }))[0].s.score >= 85, 'a score even when we know no subject in it');
  assert.deepEqual(own('theory of relativity').project.profs, []); assert.equal(own('theory of relativity').project.area, undefined, 'no area of ours beside their topic');
  assert.deepEqual(own('x', { dept: 'ME', prof: 'Dr. A Rao' }).project.profs, ['A Rao']); assert.equal(own('herbal tablets', { dept: 'PHA' }, 'A5').type, 'DEL');
  const w = world('A4', '2-2', { topic: { title: 'Fatigue of 3D-printed parts', dept: 'ME' } }); assert.ok(E.mixes({ ...w, project: 'yes' }).every(m => m.courses.some(c => c.no === 'ME F266:own')));
});
import { AREA_WORDS } from '../js/taxonomy.js';
test('everyday words belong to real project areas', () => { for (const k in AREA_WORDS) assert.ok(db.projects.areas.some(a => a.id === k), k); });
test('several career paths are read together, and Maybe counts for less than a firm plan', () => {
  const t = E.careerTopics('Core mechanical, Finance'); assert.deepEqual(t.names, ['Core mechanical', 'Finance']); assert.ok(t.main.includes('finance') && t.main.includes(E.careerTopics('Core mechanical').main[0])); assert.deepEqual(E.careerTopics('Core mechanical').main, E.careerTopics('Core mechanical, ').main);
  const s = (career, study = null) => E.scoreCourse(C('ME F485'), { priority: 'balanced', cgpa: 7, career, study }, []); assert.ok(s('Finance, Core mechanical').score > s('Finance').score); assert.match(s('Finance, Core mechanical').why.find(w => w.f === 'career').t, /core mechanical$/);
  const m = p => s('Finance', { plan: p, field: 'Robotics' }).weights.study; assert.equal(m('maybe') * 2, m('ms')); assert.equal(E.studyAs('maybe', 'Robotics'), 'further studies in robotics');
});
test('a clash always names a course and the exam date', () => {
  let exam = 0, hrs = 0, group = 0; const base = db.branches.A4.preset.map(C); for (const c of db.courses) { if (base.includes(c)) continue; const f = E.fits(base, c); if (f.ok) continue; assert.match(f.reason, /with [A-Z]+ F\d{3}/, c.no); if (f.exam) { exam++; assert.match(f.reason, /\((Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ [A-Z][a-z]{2}, (morning|afternoon)/); } else if (/together/.test(f.reason)) group++; else hrs++; } assert.ok(exam && hrs && group);
});
test('class times in a comment are understood and only unavoidable ones count', () => {
  const T = E.readTimes; assert.deepEqual(T('No 8 am classes, keep Saturday free. I like mornings'), { early: true, late: false, days: [5] }); assert.deepEqual(T('I love morning walks'), { early: false, late: false, days: [] }); assert.deepEqual(T("can't do friday"), { early: false, late: false, days: [4] });
  const c = db.courses.find(x => E.electiveType(x, 'A4', db) && E.timeHits(x, { early: true, late: false, days: [] }).length), p = { priority: 'balanced', cgpa: 7, career: 'Finance' }; assert.ok(c); const a = E.scoreCourse(c, p, []), b = E.scoreCourse(c, { ...p, times: T('no 8 am') }, []); assert.ok(b.score < a.score); assert.match(b.watch[0], /8 am class/); assert.ok(E.scoreCourse(c, { ...p, times: T('no saturday') }, []).score <= a.score);
});
test('search reads credits, then names, and topics only when no course has the name', () => {
  const about = JSON.parse(readFileSync(new URL('../data/about.json', import.meta.url))).courses, typeOf = c => E.electiveType(c, 'A4', db), S = q => E.searchCourses(db.courses.filter(c => !c.same), q, { about, typeOf });
  for (const q of ['2 credits', '2 credit courses', 'show me 2-credit electives', 'two cr', 'credits 2']) { const r = S(q); assert.equal(r.by, 'all', q); assert.ok(r.hits.length > 1 && r.hits.every(x => x.c.U === 2), q); }
  assert.ok(S('2 credit huel').hits.every(x => x.c.U === 2 && typeOf(x.c) === 'HUEL')); assert.equal(S('7 credits').hits.length, 0);
  assert.equal(S('robotics').by, 'name'); assert.ok(S('GS F233').hits.length === 1); assert.equal(S('music').by, 'name');
  const t = S('aircraft wings'); assert.notEqual(t.by, 'name'); const j = S('smart contracts'); assert.equal(j.by, 'topic'); assert.equal(j.hits[0].c.no, 'BITS F452'); assert.match(j.hits[0].why, /Smart contracts/);
  assert.equal(S('zzqx').by, 'none');
});
test('finishing more electives now leaves lighter later semesters', () => {
  const plan = E.creditPlan(db.branches.A4, db, '2-2', { h: 3 }), T = (...a) => a.map(t => ({ t })), l = (...a) => E.laterLoad(plan, T(...a)); assert.equal(l('HUEL', 'DEL', 'OPEL').left, l('HUEL', 'DEL').left - 3); assert.ok(l('HUEL', 'DEL', 'OPEL').credits < l('HUEL', 'DEL').credits); assert.ok(E.laterLoad(plan, T('HUEL'), 2).credits > l('HUEL').credits); assert.equal(E.laterLoad(null, []), null);
});
test('grade cut-offs fall from A to E and agree with the known average grade', () => {
  const { marks } = JSON.parse(readFileSync(new URL('../data/about.json', import.meta.url))), G = ['A', 'A-', 'B', 'B-', 'C', 'C-', 'D', 'E']; assert.ok(Object.keys(marks).length > 120);
  for (const c of db.courses) { const m = marks[c.no]; if (!m || !c.past?.g) continue; assert.equal(G[m[3].findIndex(x => x != null && x <= m[2])], c.past.g, c.no); if (c.past.up != null) assert.ok(Math.abs((m[3][0] - m[2]) / m[2] * 100 - c.past.up) <= 1.5, c.no); }
});
test('"nothing too heavy" asks for a lighter semester', () => { for (const t of ['so nothing too heavy.', 'not too hectic', 'no heavy courses']) assert.equal(E.readWant(t).goal, 'light', t); for (const t of ['heavy is fine', 'I like heavy metal']) assert.equal(E.readWant(t).goal, null, t); });

test('marking schemes add up, and other codes of a course share them', () => {
  const all = db.courses;
  for (const c of all) if (c.how) assert.ok(Math.abs(c.how[0].reduce((n, x) => n + x[1], 0) - 100) < .01, c.no);
  assert.ok(all.filter(c => c.how).length > 50); assert.deepEqual(C('INSTR F244').how, C('EEE F244').how);
  for (const c of all) if (c.how && c.tags.styles.includes('projects')) assert.ok(c.how[0].some(x => ['proj', 'asg', 'pres', 'cont'].includes(x[0])), c.no);
});
test('lunch: another section is used when it frees hour 4, 5 or 6, and a day with no way out is named', () => {
  const sec = (id, slots) => ({ id, kind: id[0], slots: parseSlots(slots) }), mk = (no, ...sections) => ({ no, title: no, midsem: '', compre: '', sections });
  const day = mk('A', sec('L1', 'M 4 5')), two = mk('B', sec('L1', 'M 6'), sec('L2', 'M 7')), one = mk('C', sec('L1', 'M 6'));
  const r = E.withLunch([day, two]); assert.deepEqual(r.days, []); assert.equal(r.picks.find(p => p.no === 'B').section.id, 'L2');
  assert.deepEqual(E.withLunch([day, one]).days, [0]); assert.equal(E.withLunch([one, two, mk('D', sec('L1', 'M 6'))]).ok, false);
});
test('the dates students act on are in order', () => { const d = db.dates; assert.ok(d.projects < d.register && d.register < d.classes && d.classes < d.swap && d.swap < d.withdraw && d.withdraw < d.midsems[0] && d.midsems[1] < d.compres[0]); });
test('EVS moves between 2-1 and 2-2 with the student, and the degree total stays the same', () => {
  const at = (code, when, sem) => E.atSem(E.moveEvs(E.withDuals(db), code, when), sem).branches[code], sum = (b, sem) => E.creditPlan(b, db, sem, {});
  assert.ok(at('A4', null, '2-2').preset.includes(E.EVS)); const done = at('A4', '2-1', '2-2'); assert.ok(!done.preset.includes(E.EVS) && done.before.includes(E.EVS));
  const left = at('A1', '2-2', '2-2'); assert.ok(left.preset.includes(E.EVS) && !left.before.includes(E.EVS)); assert.ok(!at('A1', null, '2-2').preset.includes(E.EVS));
  assert.ok(at('B4A7', '2-2', '2-2').preset.includes(E.EVS));
  const aj = at('AJ', '2-2', '2-2'); assert.ok(!aj.preset.includes(E.EVS) && !aj.before.includes(E.EVS), 'AJ has no EVS'); assert.deepEqual(Object.keys(db.branches).filter(k => !E.hasEvs(db.branches[k])), ['AJ']); assert.ok(E.hasEvs(E.withDuals(db).branches.B1AJ), 'it comes with the M.Sc.');
  const a = sum(at('A4', null, '2-2'), '2-2'), b = sum(done, '2-2'); assert.equal(a.total, b.total); assert.equal(a.cdc - b.cdc, 3);
});
test('4-2 is there for single degrees that do Practice School in 4-1', () => {
  assert.ok(E.OPEN.includes('4-2')); const b = E.atSem(db, '4-2').branches.A4, one = E.creditPlan(b, db, '4-1', { h: 8 }), two = E.creditPlan(b, db, '4-2', { h: 8 });
  assert.deepEqual(b.preset, []); assert.equal(one.total, two.total); assert.equal(one.ps - two.ps, 20); assert.equal(two.sems, 1); assert.equal(two.courses, one.courses); assert.equal(two.ps, 0); assert.equal(E.laterLoad(two, []), null);
});
test('two codes in the other order still mean the dual degree', () => { const d = E.withDuals(db); assert.equal(E.branchOf('A4B1', d), 'B1A4'); assert.equal(E.branchOf('2023B1A40001P', d), 'B1A4'); assert.equal(E.branchOf('A4', d), 'A4'); });
test('the degrees that started recently', () => {
  for (const [k, n, h] of [['AD', 6, 0], ['AJ', 5, 0], ['B7', 5, 0]]) { const b = E.atSem(db, '2-2').branches[k]; assert.equal(b.preset.length, n, k); assert.equal(b.untimed.length, h, k); }
  assert.equal(E.atSem(db, '3-2').branches.B7.untimed.length, 3); const d = E.withDuals(db);
  assert.ok(!d.branches.B5AD.sem['3-2'].includes('MAC F241')); assert.ok(d.branches.B7A3.sem['3-1'].includes('EEE F214')); assert.ok(!d.branches.B4AD.sem['3-1'].includes('MAC F214'), 'same subject once');
  assert.equal(E.branchOf('2024ADPS0001P', d), 'AD'); assert.equal(E.branchOf('2025B7AD0001P', d), 'B7AD'); assert.equal(E.electiveType(db.courses.find(c => c.no === 'MAC F411'), 'AD', E.atSem(db, '3-2')), 'DEL');
});
test('branches can be typed by name', () => { for (const [t, k] of [['Mechanical', 'A4'], ['mech', 'A4'], ['CSE', 'A7'], ['Computer Science', 'A7'], ['EEE', 'A3'], ['Electronics and Instrumentation Engineering', 'A8'], ['chemistry', 'B2'], ['Chemical Engg', 'A1'], ['chem', null], ['a4', 'A4'], ['2025A4PS0123P', 'A4'], ['A9', null]]) assert.equal(E.branchOf(t, db), k, t); });
test('an elective finished earlier counts for prerequisites', () => { const s = d => E.prereqStatus(C('ECON F355') && { no: 'X F1', prereq: [['ECON F354']] }, 'A4', db, db.branches.A4.preset, d).state; assert.equal(s([]), 'missing'); assert.equal(s(['ECON F354']), 'met'); assert.equal(s(['FIN F311']), 'met', 'the same course under another code'); });
test('sections that must be picked really are the ones that work', () => {
  const base = db.branches.A4.preset.map(C); let n = 0;
  for (const c of db.courses) { if (!E.electiveType(c, 'A4', db) || !E.fits(base, c).ok) continue; for (const x of E.sectionsFor(base, c)) { n++; assert.ok(x.yes.length, c.no); for (const id of x.not) assert.ok(!E.solve([...base, c], { [x.no + ':' + x.kind]: id }).ok); } }
  assert.ok(n > 20); assert.deepEqual(E.sectionsFor(base, C('ME F485')).map(x => [x.no, x.yes]), E.sectionsFor(base, C('AN F312')).map(x => [x.no, x.yes]));
});
test('the course for students outside computer science is not offered to them', () => { const d = at('3-2'), c = { no: 'BITS F232', dept: 'BITS', bar: ['CS', 'MAC'], tags: { topics: ['software'], skills: [], styles: [] } }; assert.equal(E.electiveType(c, 'A7', d), null); assert.equal(E.electiveType(c, 'AD', d), null); assert.equal(E.electiveType(c, 'A4', d), 'OPEL'); });
test('a dual degree counts the DELs of its two degrees separately', () => {
  const d = dat('4-2'), b = d.branches.B1A4, c = n => d.courses.find(x => x.no === n); assert.deepEqual(b.need, { h: 8, d: 15, e: 12, o: 0 });
  assert.deepEqual(E.halves(c('BIO F418'), b, d), ['d']); assert.deepEqual(E.halves(c('ME F441'), b, d), ['e']); assert.deepEqual(E.halves(c('ME F441'), at('4-2').branches.A4, at('4-2')), ['d']);
  for (const k of DUALS) for (const x of d.courses) if (E.electiveType(x, k, d) === 'DEL') assert.ok(E.halves(x, d.branches[k], d).length, k + ' ' + x.no);
  const p = E.creditPlan(b, d, '4-1', { h: 8, d: 6, e: 9 }); assert.deepEqual(p.electives, { h: 0, d: 9, e: 3, o: 0 }); assert.equal(E.laterLoad(p, [{ t: 'DEL', k: ['e'], u: 3 }]).left, 9); assert.equal(E.laterLoad(p, [{ t: 'HUEL', k: ['h'], u: 3 }]).left, 12, 'an extra HUEL finishes nothing');
  const own = E.projectsFor('B1A4', d, { priority: 'balanced', cgpa: 7.5, year: 4, career: 'Core mechanical', strengths: [] }).filter(x => x.c.dept === 'ME'); assert.ok(own.length && own.every(x => x.c.type === 'DEL' && x.c.no.startsWith('ME F266')), 'a project in the second degree’s department is a DEL too');
});
