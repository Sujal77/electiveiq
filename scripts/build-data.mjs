// Combines official timetable rows with ElectiveIQ's own tags. Run: npm run build:data
import { readFileSync, writeFileSync } from 'node:fs';
import { parseRows } from '../js/importer.js';
const here = new URL('.', import.meta.url);
const load = (...files) => { const { courses, errors } = parseRows(files.map(f => readFileSync(new URL(f, here), 'utf8')).join('\n')); if (errors.length) throw new Error(errors.join('\n')); return courses; };
const courses = load('even-rows.txt'), odd = load('odd-rows.txt');
const tags = new Map(['tags.txt', 'tags-odd.txt'].flatMap(f => readFileSync(new URL(f, here), 'utf8').split('\n')).filter(l => l && l[0] !== '#').map(l => { const [n, t, s, y] = l.split('|'); return [n, { topics: t.split(' '), skills: s.split(' '), styles: y.split(' ') }]; }));
// Ran last even semester, not in this one. Our notes on them stay in the text files, and the site says they are not running.
const last = readFileSync(new URL('not-now.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|')), gone = new Set([...last.map(x => x[0]),
  // Cancelled during First Semester 2026-27: gone from its timetable of 26 November 2026.
  'BITS F437', 'ECON F415', 'ME F423', 'ME F428']);
// GS F342 runs in this timetable but is missing from the document's Pool of Humanities courses.
const notInPool = new Set(['GS F342']);
const required = new Set(['BITS F225', 'ECON F211', 'MGTS F211', 'MATH F211']);
// The same class listed again under other codes. Copied, or marked, so that each branch sees its own code and nobody is offered it twice.
const alias = (list, dept, from, nums) => { for (const n of nums) list.push({ ...list.find(c => c.no === `${from} ${n}`), no: `${dept} ${n}`, same: `${from} ${n}` }); };
const mark = (list, pairs) => { for (const [a, b] of pairs) list.find(c => c.no === a).same = b; };
const EEE8 = ['F241', 'F242', 'F243', 'F244', 'F341', 'F342', 'F424', 'F432', 'F216'];
mark(courses, [...EEE8.map(n => [`INSTR ${n}`, `EEE ${n}`]), ...EEE8.slice(0, 5).map(n => [`ECE ${n}`, `EEE ${n}`]), ['CS F241', 'EEE F241'], ['MF F221', 'ME F221'], ['MF F320', 'ME F320'], ['MF F421', 'MF F319'], ['FIN F212', 'ECON F212'], ['FIN F311', 'ECON F354'], ['FIN F313', 'ECON F412'], ['FIN F315', 'ECON F315']]);
alias(odd, 'ECE', 'EEE', ['F211', 'F212', 'F214', 'F215', 'F311', 'F434']); alias(odd, 'INSTR', 'EEE', ['F211', 'F212', 'F214', 'F215', 'F313']); alias(odd, 'CS', 'EEE', ['F215']); alias(odd, 'MF', 'ME', ['F211', 'F216', 'F314']);
mark(odd, [['BITS F482', 'ECON F414'], ['BITS F494', 'CE F434'], ['FIN F212', 'ECON F212'], ['FIN F313', 'ECON F412'], ['FIN F315', 'ECON F315']]);
// Discipline electives each degree needs, as [credits, least number of courses], printed under its chart in the Academic Bulletin 2025-26 (pages IV-3 to IV-30).
// Every degree also needs 8 credits of humanities electives (at least 3 courses) and 15 of open electives (at least 5), page IV-1.
const DELS = { A1: [15, 5], A2: [12, 4], A3: [12, 4], A4: [12, 4], A5: [12, 4], A7: [12, 4], A8: [12, 4], AA: [12, 4], AB: [12, 4], AD: [12, 4], AJ: [12, 4], B1: [15, 4], B2: [12, 4], B3: [18, 6], B4: [15, 5], B5: [15, 4], B7: [15, 4] };
// Name, departments, then the CDCs of 2-1, 2-2, 3-1 and 3-2, from the semester charts in Details of Programmes. Last: a note, if there is one.
const S21 = 'MATH F211', E = 'BITS F225';
const PLAN = {
  A1: ['B.E. Chemical', ['CHE'], [`CHE F211,CHE F212,CHE F213,CHE F214,${S21},${E}`, 'CHE F241,CHE F242,CHE F243,CHE F244,ECON F211', 'CHE F311,CHE F312,CHE F313,CHE F314', 'CHE F341,CHE F342,CHE F343']],
  A2: ['B.E. Civil', ['CE'], [`CE F211,CE F231,CE F213,CE F230,${S21}`, `CE F241,CE F242,CE F243,CE F244,ECON F211,${E}`, 'CE F312,CE F313,CE F320', 'CE F321,CE F342,CE F343']],
  A3: ['B.E. Electrical and Electronics', ['EEE'], [`EEE F211,EEE F212,EEE F214,EEE F215,${S21}`, `EEE F241,EEE F242,EEE F243,EEE F244,ECON F211,${E}`, 'EEE F311,EEE F313,MATH F212', 'EEE F312,EEE F341,EEE F342']],
  A4: ['B.E. Mechanical', ['ME'], [`ME F211,ME F212,ME F216,ME F217,${S21}`, `ME F218,ME F219,ME F220,ME F221,ECON F211,${E}`, 'ME F314,ME F315,ME F316,ME F317', 'ME F318,ME F319,ME F320,ME F341']],
  A5: ['B.Pharm.', ['PHA'], [`PHA F211,PHA F217,PHA F242,BITS F219,${S21},${E}`, 'PHA F215,PHA F241,PHA F244,BITS F111,MATH F113', 'PHA F311,PHA F312,PHA F313,PHA F315', 'PHA F341,PHA F342,PHA F343,PHA F344'], 'The pattern may have changed for your batch, so check this list. In the tentative timetable for 2-2, the only tutorials of BITS F111 and PHA F241 are both on Thursday hour 1, so ask your department which one will move.'],
  A7: ['B.E. Computer Science', ['CS'], [`CS F213,CS F214,CS F215,CS F222,${S21}`, `CS F211,CS F212,CS F241,ECON F211,${E}`, 'CS F301,CS F342,CS F351,CS F372', 'CS F303,CS F363,CS F364']],
  A8: ['B.E. Electronics and Instrumentation', ['INSTR', 'EEE'], [`INSTR F211,INSTR F212,INSTR F214,INSTR F215,${S21}`, `INSTR F241,INSTR F242,INSTR F243,INSTR F244,ECON F211,${E}`, 'INSTR F311,INSTR F312,INSTR F313', 'INSTR F341,INSTR F342,INSTR F343']],
  AA: ['B.E. Electronics and Communication', ['ECE', 'EEE'], [`ECE F211,ECE F212,ECE F214,ECE F215,${S21}`, `ECE F241,ECE F242,ECE F243,ECE F244,ECON F211,${E}`, 'ECE F311,ECE F314,ECE F434', 'ECE F341,ECE F343,ECE F344']],
  AB: ['B.E. Manufacturing', ['MF'], [`MF F211,MF F216,MF F217,MF F218,${S21}`, `MF F219,MF F220,MF F221,MF F222,ECON F211,${E}`, 'MF F314,MF F315,MF F316', 'MF F317,MF F318,MF F319,MF F320']],
  AD: ['B.E. Mathematics and Computing', ['MAC'], [`MAC F211,MAC F212,MAC F213,MAC F214,${S21},${E}`, 'MAC F241,MAC F242,MAC F243,MAC F244,MAC F245,ECON F211', 'MAC F311,MAC F312,MAC F313,MAC F314', 'MAC F341,MAC F342']],
  // The Bulletin's chart also prints BITS F225 (EVS) for AJ, but its students don't have it: they do BITS F240, whose midsem was at the same time in First Semester 2026-27. In a dual degree EVS comes with the M.Sc.
  AJ: ['B.E. Environmental and Sustainability', ['ENVS'], [`ENVS F211,ENVS F212,CHE F211,BITS F240,${S21}`, 'ENVS F221,ENVS F222,ENVS F223,ENVS F224,ECON F211', 'ENVS F311,ENVS F312,ENVS F313,ENVS F314', 'ENVS F321,ENVS F322,ENVS F323,ENVS F324']],
  B1: ['M.Sc. Biological Sciences', ['BIO'], [`BIO F211,BIO F212,BIO F213,BIO F214,${S21},${E}`, 'BIO F241,BIO F242,BIO F243,BIO F244,ECON F211', 'BIO F311,BIO F312,BIO F313', 'BIO F215,BIO F341,BIO F342']],
  B2: ['M.Sc. Chemistry', ['CHEM'], [`CHEM F211,CHEM F212,CHEM F213,CHEM F214,PHY F212,${S21}`, `CHEM F241,CHEM F242,CHEM F243,CHEM F244,ECON F211,${E}`, 'CHEM F311,CHEM F312,CHEM F313', 'CHEM F341,CHEM F342,CHEM F343']],
  B3: ['M.Sc. Economics', ['ECON', 'FIN'], [`ECON F211,ECON F212,ECON F213,ECON F214,${S21},${E}`, 'ECON F241,ECON F242,ECON F243,ECON F244,MGTS F211', 'ECON F311,ECON F312,ECON F313', 'ECON F341,ECON F342,ECON F343']],
  B4: ['M.Sc. Mathematics', ['MATH'], [`MATH F212,MATH F213,MATH F214,MATH F215,${S21},${E}`, 'MATH F241,MATH F242,MATH F243,MATH F244,ECON F211', 'MATH F311,MATH F312,MATH F313', 'MATH F341,MATH F342,MATH F343']],
  B5: ['M.Sc. Physics', ['PHY'], [`PHY F211,PHY F212,PHY F213,PHY F214,${S21},${E}`, 'PHY F241,PHY F242,PHY F243,PHY F244,ECON F211', 'PHY F311,PHY F312,PHY F313', 'PHY F341,PHY F342,PHY F343,PHY F344']],
  // The Bulletin's chart has SNS F212 and F213 in 2-1 and F241 and F242 in 2-2. Pilani's two timetables of 2026-27 run them the other way round.
  B7: ['M.Sc. Semiconductor and Nanoscience', ['SNS'], [`SNS F211,SNS F214,SNS F241,SNS F242,${S21},${E}`, 'SNS F212,SNS F213,SNS F243,SNS F244,ECON F211', 'SNS F311,SNS F312,SNS F313', 'SNS F341,SNS F342,SNS F343']]
};
const SEMS = ['2-1', '2-2', '3-1', '3-2'];
// Where the official dual-degree charts (Details of Programmes, pages 28 to 67) differ from putting the two charts together, which js/engine.js does.
const DUAL = { url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf', more: 'https://www.bits-pilani.ac.in/wp-content/uploads/uploadsnew/Academic-Bulletin-2025-26.pdf', skip: { B2A1: ['CHE F214'], B5AD: ['MAC F241'] }, keep: { B7: ['EEE F214', 'ECE F214', 'INSTR F214'] }, late: Object.fromEntries(['B5A2', 'B5A3', 'B5AA', 'B5A8', 'B5AJ'].map(k => [k, ['PHY F344']])),
  // The chart has it in 3-2, but in the timetable of 23 December 2026 it is at the same hours as a second-year CDC of these branches.
  held: Object.fromEntries(['A1', 'A2', 'A3', 'A4', 'A8', 'AA', 'AB', 'AD', 'AJ'].map(k => ['B1' + k, ['BIO F215']])) };
// First year, which a student has finished before 2-1: code, title, units.
const FIRST = [['BIO F110', 'Biology Laboratory', 1], ['BIO F111', 'General Biology', 3], ['CHEM F110', 'Chemistry Laboratory', 1], ['CHEM F111', 'General Chemistry', 3], ['MATH F111', 'Mathematics I', 3], ['MATH F112', 'Mathematics II', 3], ['MATH F113', 'Probability and Statistics', 3], ['PHY F110', 'Physics Laboratory', 1], ['PHY F111', 'Mechanics, Oscillations and Waves', 3], ['BITS F110', 'Engineering Graphics', 2], ['BITS F111', 'Thermodynamics', 3], ['BITS F112', 'Technical Report Writing', 2], ['ME F112', 'Workshop Practice', 2], ['CS F111', 'Computer Programming', 4], ['EEE F111', 'Electrical Sciences', 3]];
// CDCs on a chart that its timetable does not list, so their hours cannot be checked.
const NOHOURS = [['CHEM F211', 'Physical Chemistry I', 3], ['CHEM F242', 'Chemical Experimentation I', 3], ['PHA F217', 'Pharmaceutical Microbiology', 3],
  // No batch of these degrees has reached third year yet.
  ['ENVS F311', 'Environmental Modelling', 3], ['ENVS F312', 'Air Pollution Control', 3], ['ENVS F313', 'Digital Sustainability', 3], ['ENVS F314', 'Environmental Engineering Lab', 3], ['ENVS F321', 'Sustainability Policies and Measures', 3], ['ENVS F322', 'Solid and Hazardous Waste Management', 3], ['ENVS F323', 'Sustainable Urban Design and Smart Cities', 3], ['ENVS F324', 'Environmental Economics and Governance', 3],
  ['SNS F311', 'Semiconductor Thin Film Technology', 3], ['SNS F312', 'Molecular Simulations', 3], ['SNS F313', 'Instrumental Methods of Analysis', 4], ['SNS F341', 'Principles of Nanobiotechnology', 3], ['SNS F342', 'Principles of Nanophotonics and Devices', 3], ['SNS F343', 'Advanced Nanofabrication', 3]];
// The same subject taught under each branch's own code.
const EQUAL = [['EEE F211', 'ECE F211', 'INSTR F211'], ['EEE F214', 'ECE F214', 'INSTR F214', 'SNS F242'], ['EEE F212', 'ECE F212', 'INSTR F212', 'PHY F212'], ['ME F211', 'MF F211', 'CE F211'], ['ME F212', 'CHE F212', 'CE F231', 'MF F218'],
  ['EEE F241', 'CS F241', 'ECE F241', 'INSTR F241'], ['EEE F242', 'ECE F242', 'INSTR F242'], ['EEE F243', 'ECE F243', 'INSTR F243'], ['CS F222', 'MATH F213', 'MAC F213'], ['MATH F214', 'MAC F214'], ['CS F213', 'MAC F212'], ['CS F211', 'MAC F242'], ['CS F364', 'MAC F341'], ['CS F320', 'MAC F312'], ['MATH F313', 'MAC F241'], ['MATH F215', 'MAC F311'], ['PHY F242', 'SNS F212'], ['ECON F212', 'FIN F212'],
  ['CS F215', 'EEE F215', 'ECE F215', 'INSTR F215'], ['EEE F311', 'ECE F311'], ['EEE F434', 'ECE F434'], ['EEE F313', 'INSTR F313'], ['ME F314', 'MF F314'], ['ME F320', 'MF F320'], ['EEE F341', 'ECE F341', 'INSTR F341'], ['EEE F342', 'INSTR F342'], ['ECON F414', 'BITS F482'], ['ECON F415', 'BITS F468'], ['CE F434', 'BITS F494'], ['MF F319', 'MF F421'], ['ECON F354', 'FIN F311'], ['ECON F412', 'FIN F313'], ['ECON F315', 'FIN F315'], ['EEE F216', 'INSTR F216']];
// Titles of prerequisites that are not in the loaded timetable.
const NAMES = { 'CHEM F333': 'Chemistry of Materials', 'BIOT F212': 'Microbiology', 'BITS F201': 'Material Science and Engineering', 'ME F213': 'Materials Science and Engineering', 'MF F213': 'Materials Science and Engineering', 'ME F214': 'Applied Thermodynamics', 'PHY F414': 'Physics of Advanced Materials', 'PHY F345': 'Quantum Mechanics for Engineers', 'CE F212': 'Transport Phenomena', 'PHA F214': 'Anatomy, Physiology and Hygiene', 'PHA F216': 'Pharmaceutical Formulations I', 'CHEM F111': 'General Chemistry', 'EEE F111': 'Electrical Sciences', 'BITS F111': 'Thermodynamics',
  'BIO F110': 'Biology Laboratory', 'BIO F111': 'General Biology', 'MATH F111': 'Mathematics I', 'MATH F112': 'Mathematics II', 'MATH F113': 'Probability and Statistics', 'MATH F211': 'Mathematics III', 'PHY F111': 'Mechanics, Oscillations and Waves', 'CS F111': 'Computer Programming',
  'CS F222': 'Discrete Structures', 'CS F429': 'Natural Language Processing', 'BITS F464': 'Machine Learning', 'ME F211': 'Mechanics of Solids', 'ME F212': 'Fluid Mechanics', 'MATH F313': 'Numerical Analysis', 'MATH F214': 'Elementary Real Analysis', 'CHE F341': 'Chemical Engineering Laboratory II', 'CHE F212': 'Fluid Mechanics', 'CHE F311': 'Kinetics and Reactor Design',
  'CHE F313': 'Separation Processes II', 'CE F211': 'Mechanics of Solids', 'CE F311': 'Design of Concrete Structures', 'EEE F311': 'Communication Systems', 'EEE F214': 'Electronic Devices', 'ECE F214': 'Electronic Devices', 'EEE F211': 'Electrical Machines', 'CHEM F213': 'Physical Chemistry II', 'CHEM F311': 'Organic Chemistry III', 'CHEM F211': 'Physical Chemistry I', 'FIN F212': 'Fundamentals of Finance and Accounting', 'FIN F311': 'Derivatives and Risk Management', 'PHY F212': 'Electromagnetic Theory I', 'CS F215': 'Digital Design', 'CS F214': 'Logic in Computer Science', 'PHY F211': 'Classical Mechanics', 'PHY F311': 'Quantum Mechanics II', 'CE F231': 'Fluid Mechanics', 'MF F218': 'Transport Phenomena in Manufacturing' };
const pre = new Map();
for (const l of readFileSync(new URL('prereqs.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [who, need] = l.split('|'), v = need === '-' ? [] : need.split(' + ').map(g => g.split('/'));
  for (const n of who.match(/[A-Z]+ F\d+/g)) { if (pre.has(n)) throw new Error('Listed twice: ' + n); if (!gone.has(n) && ![...courses, ...odd].some(c => c.no === n)) throw new Error('Not loaded: ' + n); pre.set(n, v); }
}
for (const g of [...pre.values()].flat()) if (!g.some(n => NAMES[n.replace('~', '')] || [...courses, ...odd].some(c => c.no === n.replace('~', '')))) throw new Error('No title for ' + g);
const past = new Map(readFileSync(new URL('curve.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [no, g, up, n] = l.split('|'); if (!gone.has(no) && ![...courses, ...odd].some(c => c.no === no)) throw new Error('Not loaded: ' + no); if (g && !/^(A|A-|B|B-|C|C-|D)$/.test(g)) throw new Error('Bad grade: ' + l); return [no, { g: g || null, up: up === '' ? null : +up, n: +n }]; }));
const projects = { rules: 'http://arcd.bits-pilani.ac.in/faq/faq.htm', guide: 'https://sacbitspilani.wordpress.com/wp-content/uploads/2023/11/project-type-courses-sac.pdf', faculty: 'https://www.bits-pilani.ac.in/wp-content/uploads/Mechanical_Pilani.pdf', depts: {}, areas: [] };
for (const l of readFileSync(new URL('projects.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const f = l.split('|');
  if (l[0] === '@') projects.depts[f[0].slice(1)] = { name: f[1], hours: f[2] || undefined, url: `https://www.bits-pilani.ac.in/pilani/${f[3]}/` };
  else { if (!projects.depts[f[0]] || f.length !== 6) throw new Error('Bad project line: ' + l); projects.areas.push({ dept: f[0], id: f[1], title: f[2], topics: f[3].split(' '), skills: f[4].split(' '), profs: f[5] ? f[5].split('; ') : [] }); }
}
// How a course was marked, from its handout: [[[part, weight], ...], midsem and compre book rule]. The parts must add up to 100.
const PARTS = new Set(['mid', 'comp', 'quiz', 'tut', 'lab', 'asg', 'proj', 'pres', 'part', 'cont']), handout = new Map();
for (const l of readFileSync(new URL('handouts.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [no, list, book] = l.split('|'), v = list.split(', ').map(x => { const [k, n] = x.split(' '); return [k, +n]; });
  if (handout.has(no) || !/^[cob-]{2}$/.test(book) || v.some(([k, n]) => !PARTS.has(k) || !(n > 0)) || Math.abs(v.reduce((a, x) => a + x[1], 0) - 100) > .01) throw new Error('Bad handout line: ' + l);
  if (![...courses, ...odd].some(c => c.no === no) && !gone.has(no)) throw new Error('handouts.txt: unknown course ' + no);
  handout.set(no, [v, book]);
}
const marking = c => handout.get(c.no) ?? handout.get(c.same) ?? EQUAL.find(g => g.includes(c.no))?.map(n => handout.get(n)).find(Boolean);
// The kind of work in a course is judged from its title, and corrected by its handout where we have one.
const kinds = (styles, how) => {
  if (!how) return styles;
  const w = Object.fromEntries(how[0]), sum = (...k) => k.reduce((a, x) => a + (w[x] || 0), 0), open = sum('asg', 'proj', 'pres', 'cont') > 0;
  const is = { exams: sum('mid', 'comp') >= 65, quizzes: sum('quiz', 'tut') >= 20, labs: sum('lab') >= 10, projects: sum('proj') >= 10 || (!sum('proj') && open && styles.includes('projects')), presentations: sum('pres') >= 10 || (open && styles.includes('presentations')), writing: open && styles.includes('writing') };
  return Object.keys(is).filter(k => is[k]);
};
const evenNo = new Set(courses.map(c => c.no)), oddNo = new Set(odd.map(c => c.no));
// Courses of another department that the official lists count as a discipline elective.
const dels = {};
for (const l of readFileSync(new URL('del.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [d, list] = l.split('|'); dels[d] = list.match(/[A-Z]+ F\d+/g);
  for (const n of dels[d]) if (!evenNo.has(n) && !oddNo.has(n) && !gone.has(n)) throw new Error('Not loaded: ' + n);
}
// Second-year CDCs are offered to other branches only from CS, ECON and MATH. Third-year ones only where tags.txt judges them a sensible elective.
const cdcs = i => new Set(Object.values(PLAN).flatMap(p => p[2][i].split(','))), second = new Set([...cdcs(0), ...cdcs(1)]), third = new Set([...cdcs(2), ...cdcs(3)]);
const finish = (list, other) => list.map(c => {
  const dept = c.no.split(' ')[0], own = tags.get(c.no) || tags.get(c.same), cdc = second.has(c.no) || third.has(c.no);
  if (!own && !cdc && !FIRST.some(f => f[0] === c.no)) throw new Error('No tags for ' + c.no);
  const humanities = (['GS', 'HSS'].includes(dept) || ['BITS F214', 'BITS F226', 'BITS F385'].includes(c.no)) && !notInPool.has(c.no);
  return { ...c, dept, humanities, institute: required.has(c.no), core: second.has(c.no) || / F1/.test(c.no) || (third.has(c.no) && !own), own: ['CHE F315', 'CE F416', 'BITS F218', 'BITS F219', 'PHY F214', 'BIO F231'].includes(c.no) || undefined, bar: { 'BITS F232': ['CS', 'MAC'] }[c.no] /* its own description: for students outside computer science */, both: other.has(c.no) || other.has(c.same) || undefined, past: past.get(c.no) ?? (c.no === 'MF F421' ? undefined : past.get(c.same)), prereq: pre.get(c.no) ?? pre.get(c.same) ?? null, how: marking(c), tags: own ? { ...own, styles: kinds(own.styles, marking(c)) } : { topics: [], skills: [], styles: [] } };
});
const out = finish(courses, oddNo), oddOut = finish(odd, evenNo);
const known = new Map([...FIRST, ...NOHOURS].map(([n, t, u]) => [n, { t, u }])); for (const c of [...oddOut, ...out]) known.set(c.no, { t: c.title, u: c.U });
const units = {}, titles = {};
for (const n of new Set([...FIRST.map(f => f[0]), ...Object.values(PLAN).flatMap(p => p[2].flatMap(x => x.split(',')))])) { const k = known.get(n); if (!k?.u) throw new Error('No units for ' + n); units[n] = k.u; titles[n] = k.t; }
const only = (list, other) => list.filter(c => !other.has(c.no)).map(c => [c.no, c.title]);
const EVEN = { title: 'Tentative timetable, Second Semester 2026-27 (23 December 2026)', url: 'https://academic.bits-pilani.ac.in/', semester: 'Second Semester 2026-27' };
const ODD = { title: 'Timetable, First Semester 2026-27 (26 November 2026)', url: 'https://academic.bits-pilani.ac.in/Downloads/Time-Table/Timetable_26_Nov_2026_9ae328ea-d5de-481c-a47b-8b76b2f44cf4.pdf', semester: 'First Semester 2026-27' };
// Minors: name|courses|units|core|electives|note, then titles of the courses that are in neither timetable.
const minors = { title: 'Academic Bulletin 2025-26', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/uploadsnew/Academic-Bulletin-2025-26.pdf', titles: {}, list: [] };
for (const l of readFileSync(new URL('minors.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [name, n, u, core, more, note] = l.split('|'), codes = x => x.split(', ').map(g => g.split('/'));
  if (!u) { minors.titles[name] = n; continue; }
  minors.list.push({ name, n: +n, u: +u, core: codes(core), more: codes(more), ...(note && { note }) });
}
for (const m of minors.list) for (const c of [...m.core, ...m.more].flat()) if (!/^[A-Z]{2,5} [FG]\d{3}$/.test(c) || (!known.has(c) && !minors.titles[c])) throw new Error(`minors.txt: ${m.name}: ${c}`);
for (const c in minors.titles) if (known.has(c)) delete minors.titles[c];
const db = {
  id: 'pilani-2026-27-2', campus: 'Pilani', semester: 'Second Semester 2026-27', tentative: true, parity: 'even', source: EVEN, other: { ...ODD, only: only(oddOut, evenNo) },
  last: { semester: 'Second Semester 2025-26', only: last.filter(([n]) => !oddNo.has(n)) }, // ran last year, in neither timetable now
 
  structure: { title: 'Details of Programmes', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf' },
  prereqs: { title: 'Prerequisites list (22 November 2025)', url: 'https://academic.bits-pilani.ac.in/Downloads/Pre-requisite_Website_22-11-2025.pdf' },
  // Academic Calendar 2026-27 (15 September 2026) and the project notice of 16 October 2026, both on the AUGSD site.
  dates: { url: 'https://academic.bits-pilani.ac.in/Downloads/Academic_Calendar_2026_27_15_Sep_2026.pdf', projects: '2026-12-20', projectsUrl: 'https://academic.bits-pilani.ac.in/Downloads/NOTICE_Project_Application_For_II_Sem_2026-2027.pdf', register: '2027-01-06', classes: '2027-01-07', swap: '2027-01-23', withdraw: '2027-02-25', midsems: ['2027-03-08', '2027-03-15'], compres: ['2027-05-03', '2027-05-18'] },
  links: { handouts: 'https://academic.bits-pilani.ac.in/Student/All_Courses_Handouts/All_Courses_Handouts_Part_II.aspx', studydeck: 'https://studydeck.bits-sutechteam.org/resources', papers: 'https://library.bits-pilani.ac.in/me/pyq/Pilani', nalanda: 'https://nalanda.bits-pilani.ac.in', augsd: 'https://academic.bits-pilani.ac.in' },
  curve: { title: 'The Curve', url: 'https://curve.thepilani.online' },
  dels: { url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf', ...dels },
  projects,
  names: { ...NAMES, ...titles }, units, equal: EQUAL, first: FIRST.map(f => f[0]),
  branches: Object.fromEntries(Object.entries(PLAN).map(([k, [name, depts, sems, note]]) => {
    const sem = { ...Object.fromEntries(SEMS.map((s, i) => [s, sems[i].split(',')])), '4-1': [], '4-2': [] };
    return [k, { name, depts, sem, preset: sem['2-2'].filter(n => evenNo.has(n)), before: sem['2-1'], need: { h: 8, d: DELS[k][0], o: 15 }, least: { h: 3, d: DELS[k][1], o: 5 }, ...(note && { note }) }];
  })),
  dual: DUAL,
  minors,
  courses: out
};
// One course per line keeps diffs readable.
const write = (name, { courses: cs, ...rest }) => { writeFileSync(new URL(`../data/${name}.json`, here), JSON.stringify(rest).slice(0, -1) + ',"courses":[\n' + cs.map(c => JSON.stringify(c)).join(',\n') + '\n]}\n'); console.log(name, cs.length, 'courses,', cs.reduce((n, c) => n + c.sections.length, 0), 'sections'); };
write('pilani-2026-27-2', db);
// The odd semester isn't published until its new timetable is out. Its rows are still checked here, and say which courses also ran in it.
// What each course is about. Kept apart from the timetable so the first page stays light: { id: [intro, [topics], second paragraph, 1 if The Curve has a page] }, no topics where the Bulletin has none.
const more = new Map(readFileSync(new URL('more.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|')));
const onCurve = new Set(readFileSync(new URL('curve-list.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').flatMap(l => { const [d, list] = l.split(': '); return list.split(' ').map(n => `${d} ${n}`); }));
// Lowest marks for each grade in the latest semester with cut-offs: { id: [year, semester, class average, [A, A-, B, B-, C, C-, D, E]] }, null where nobody got the grade.
const marks = Object.fromEntries(readFileSync(new URL('curve-marks.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [no, y, s, avg, ...cut] = l.split('|'), v = cut.map(x => (x === '' ? null : +x)), got = v.filter(x => x != null); if (v.length !== 8 || !+avg || !/^\d+(\.\d{1,2})?$/.test(avg) || v[0] == null || got.some((x, i) => !(x >= 0) || (i && x >= got[i - 1]))) throw new Error('Bad marks: ' + l); return [no, [y, +s, +avg, v]]; }));
const about = {}, haveAll = new Set(out.map(c => c.no)), notHere = n => !haveAll.has(n) && (gone.has(n) || oddNo.has(n));
for (const l of readFileSync(new URL('about.txt', here), 'utf8').split('\n')) {
  if (!l.trim() || l[0] === '#') continue;
  const [ids, intro, topics = ''] = l.split('|').map(x => x.trim()), extra = more.get(ids.split(', ')[0]); if (!extra) throw new Error('more.txt: nothing for ' + ids);
  for (const n of ids.split(', ')) { if (notHere(n)) continue; if (!haveAll.has(n)) throw new Error('about.txt: unknown course ' + n); if (about[n]) throw new Error('about.txt: twice ' + n); about[n] = [intro.replace(/^~/, ''), topics ? topics.split('; ') : [], extra, onCurve.has(n) ? 1 : 0]; }
}
for (const n in marks) if (notHere(n)) delete marks[n]; else if (!haveAll.has(n)) throw new Error('curve-marks.txt: unknown course ' + n);
for (const n of haveAll) if (!about[n]) throw new Error('about.txt: nothing for ' + n);
// Which department a project topic belongs to: words counted in the Bulletin, then our own list, which counts for more.
const lines = f => readFileSync(new URL(f, here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => l.split('|'));
const words = [...lines('topic-words.txt').map(([d, l]) => [d, l.replaceAll(' ', ',')]), ...lines('topic-phrases.txt').map(([d, l]) => [d.split(' ').map(x => x + 12).join(' '), l.replaceAll(', ', ',')])];
for (const [d] of words) for (const x of d.split(' ')) if (!projects.depts[x.replace(/\d+$/, '')]) throw new Error('Topic words: unknown department ' + x);
writeFileSync(new URL('../data/about.json', here), JSON.stringify({ words, source: { title: 'Academic Bulletin 2025-26', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/uploadsnew/Academic-Bulletin-2025-26.pdf' }, marks, courses: about }) + '\n');
