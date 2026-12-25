// Combines official timetable rows with ElectiveIQ's own tags. Run: npm run build:data
import { readFileSync, writeFileSync } from 'node:fs';
import { parseRows } from '../js/importer.js';
const here = new URL('.', import.meta.url);
const { courses, errors } = parseRows(['timetable-rows.txt', 'more-rows.txt'].map(f => readFileSync(new URL(f, here), 'utf8')).join('\n'));
if (errors.length) throw new Error(errors.join('\n'));
const tags = new Map(readFileSync(new URL('tags.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [n, t, s, y] = l.split('|'); return [n, { topics: t.split(' '), skills: s.split(' '), styles: y.split(' ') }]; }));
// GS F342 runs in this timetable but is missing from the document's Pool of Humanities courses.
const notInPool = new Set(['GS F342']);
const required = new Set(['BITS F225', 'ECON F211', 'MGTS F211']);
// The same class is listed again under these codes. Copied so that each branch sees its own code.
for (const [dept, nums] of [['ECE', ['F241', 'F242', 'F243', 'F244']], ['INSTR', ['F241', 'F242', 'F243', 'F244', 'F424', 'F432']]]) for (const n of nums) courses.push({ ...courses.find(c => c.no === 'EEE ' + n), no: `${dept} ${n}`, same: 'EEE ' + n });
for (const [a, b] of [['MF F221', 'ME F221'], ['CS F241', 'EEE F241']]) courses.find(c => c.no === a).same = b;
const PRESET = {
  A1: ['B.E. Chemical', ['CHE'], 'CHE F241,CHE F242,CHE F243,CHE F244,ECON F211'], A2: ['B.E. Civil', ['CE'], 'CE F241,CE F242,CE F243,CE F244,ECON F211'],
  A3: ['B.E. Electrical and Electronics', ['EEE'], 'EEE F241,EEE F242,EEE F243,EEE F244,ECON F211'], A4: ['B.E. Mechanical', ['ME'], 'ME F218,ME F219,ME F220,ME F221,ECON F211,BITS F225'],
  A5: ['B.Pharm.', ['PHA'], 'PHA F215,PHA F241,PHA F244', 'The pattern may have changed for your batch, so check this list.'], A7: ['B.E. Computer Science', ['CS'], 'CS F211,CS F212,CS F241,ECON F211,BITS F225'],
  A8: ['B.E. Electronics and Instrumentation', ['INSTR', 'EEE'], 'INSTR F241,INSTR F242,INSTR F243,INSTR F244,ECON F211'], AA: ['B.E. Electronics and Communication', ['ECE', 'EEE'], 'ECE F241,ECE F242,ECE F243,ECE F244,ECON F211'],
  AB: ['B.E. Manufacturing', ['MF'], 'MF F219,MF F220,MF F221,MF F222,ECON F211,BITS F225'],
  B1: ['M.Sc. Biological Sciences', ['BIO'], 'BIO F241,BIO F242,BIO F243,BIO F244,ECON F211'], B2: ['M.Sc. Chemistry', ['CHEM'], 'CHEM F241,CHEM F243,CHEM F244,ECON F211', 'CHEM F242 is also a CDC, but it is missing from the timetable data, so its hours are not checked.'],
  B3: ['M.Sc. Economics', ['ECON', 'FIN'], 'ECON F241,ECON F242,ECON F243,ECON F244,MGTS F211'], B4: ['M.Sc. Mathematics', ['MATH'], 'MATH F241,MATH F242,MATH F243,MATH F244,ECON F211'], B5: ['M.Sc. Physics', ['PHY'], 'PHY F241,PHY F242,PHY F243,PHY F244,ECON F211']
};
// What a student has finished before 2-2, from Details of Programmes: first year, then the branch's 2-1 CDCs.
const FIRST = 'BIO F110,BIO F111,CHEM F110,CHEM F111,MATH F111,MATH F112,MATH F113,PHY F110,PHY F111,BITS F110,BITS F111,BITS F112,ME F112,CS F111,EEE F111';
const SECOND = {
  A1: 'CHE F211,CHE F212,CHE F213,CHE F214', A2: 'CE F211,CE F231,CE F213,CE F230', A3: 'EEE F211,EEE F212,EEE F214,EEE F215', A4: 'ME F211,ME F212,ME F216,ME F217',
  A5: 'PHA F211,PHA F217,PHA F242', A7: 'CS F214,CS F222,CS F213,CS F215', A8: 'INSTR F211,INSTR F212,INSTR F214,INSTR F215', AA: 'ECE F211,ECE F212,ECE F214,ECE F215', AB: 'MF F211,MF F216,MF F217,MF F218',
  B1: 'BIO F211,BIO F212,BIO F213,BIO F214', B2: 'CHEM F211,CHEM F212,CHEM F213,CHEM F214,PHY F212', B3: 'ECON F211,ECON F212,ECON F213,ECON F214', B4: 'MATH F212,MATH F213,MATH F214,MATH F215', B5: 'PHY F211,PHY F212,PHY F213,PHY F214'
};
// The same subject taught under each branch's own code.
const EQUAL = [['EEE F211', 'ECE F211', 'INSTR F211'], ['EEE F214', 'ECE F214', 'INSTR F214'], ['EEE F212', 'ECE F212', 'INSTR F212', 'PHY F212'], ['ME F211', 'MF F211', 'CE F211'], ['ME F212', 'CHE F212', 'CE F231', 'MF F218'],
  ['EEE F241', 'CS F241', 'ECE F241', 'INSTR F241'], ['EEE F242', 'ECE F242', 'INSTR F242'], ['EEE F243', 'ECE F243', 'INSTR F243'], ['CS F222', 'MATH F213'], ['ECON F212', 'FIN F212']];
// Titles of prerequisites that are not in the loaded timetable.
const NAMES = { 'BIO F110': 'Biology Laboratory', 'BIO F111': 'General Biology', 'MATH F111': 'Mathematics I', 'MATH F112': 'Mathematics II', 'MATH F113': 'Probability and Statistics', 'MATH F211': 'Mathematics III', 'PHY F111': 'Mechanics, Oscillations and Waves', 'CS F111': 'Computer Programming',
  'CS F222': 'Discrete Structures', 'CS F429': 'Natural Language Processing', 'BITS F464': 'Machine Learning', 'ME F211': 'Mechanics of Solids', 'ME F212': 'Fluid Mechanics', 'MATH F313': 'Numerical Analysis', 'MATH F214': 'Elementary Real Analysis', 'CHE F341': 'Chemical Engineering Laboratory II', 'CHE F212': 'Fluid Mechanics', 'CHE F311': 'Kinetics and Reactor Design',
  'CHE F313': 'Separation Processes II', 'CE F211': 'Mechanics of Solids', 'CE F311': 'Design of Concrete Structures', 'EEE F311': 'Communication Systems', 'EEE F214': 'Electronic Devices', 'ECE F214': 'Electronic Devices', 'EEE F211': 'Electrical Machines', 'CHEM F213': 'Physical Chemistry II', 'CHEM F311': 'Organic Chemistry III', 'CHEM F211': 'Physical Chemistry I', 'FIN F212': 'Fundamentals of Finance and Accounting', 'FIN F311': 'Derivatives and Risk Management', 'PHY F212': 'Electromagnetic Theory I' };
const pre = new Map();
for (const l of readFileSync(new URL('prereqs.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [who, need] = l.split('|'), v = need === '-' ? [] : need.split(' + ').map(g => g.split('/'));
  for (const n of who.match(/[A-Z]+ F\d+/g)) { if (pre.has(n)) throw new Error('Listed twice: ' + n); if (!courses.some(c => c.no === n)) throw new Error('Not loaded: ' + n); pre.set(n, v); }
}
for (const g of [...pre.values()].flat()) if (!g.some(n => NAMES[n.replace('~', '')] || courses.some(c => c.no === n.replace('~', '')))) throw new Error('No title for ' + g);
const past = new Map(readFileSync(new URL('curve.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [no, g, up, n] = l.split('|'); if (!courses.some(c => c.no === no)) throw new Error('Not loaded: ' + no); if (g && !/^(A|A-|B|B-|C|C-|D)$/.test(g)) throw new Error('Bad grade: ' + l); return [no, { g: g || null, up: up === '' ? null : +up, n: +n }]; }));
const projects = { rules: 'http://arcd.bits-pilani.ac.in/faq/faq.htm', guide: 'https://sacbitspilani.wordpress.com/wp-content/uploads/2023/11/project-type-courses-sac.pdf', faculty: 'https://www.bits-pilani.ac.in/wp-content/uploads/Mechanical_Pilani.pdf', depts: {}, areas: [] };
for (const l of readFileSync(new URL('projects.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const f = l.split('|');
  if (l[0] === '@') projects.depts[f[0].slice(1)] = { name: f[1], hours: f[2], url: `https://www.bits-pilani.ac.in/pilani/${f[3]}/` };
  else { if (!projects.depts[f[0]] || f.length !== 6) throw new Error('Bad project line: ' + l); projects.areas.push({ dept: f[0], id: f[1], title: f[2], topics: f[3].split(' '), skills: f[4].split(' '), profs: f[5] ? f[5].split('; ') : [] }); }
}
// Which courses also ran in the odd semester, and which ran only there.
const both = new Set(), oddOnly = [];
for (const l of readFileSync(new URL('odd.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  if (!l.includes('|')) { for (const n of l.match(/[A-Z]+ F\d+/g)) { if (!courses.some(c => c.no === n)) throw new Error('Not an even-semester course: ' + n); both.add(n); } continue; }
  const [no, title] = l.split('|'); if (courses.some(c => c.no === no)) throw new Error('Also in the even semester: ' + no); oddOnly.push([no, title]);
}
// Courses of another department that the official lists count as a discipline elective.
const dels = {};
for (const l of readFileSync(new URL('del.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
  const [d, list] = l.split('|'); dels[d] = list.match(/[A-Z]+ F\d+/g);
  for (const n of dels[d]) if (!courses.some(c => c.no === n)) throw new Error('Not loaded: ' + n);
}
const allCore = new Set(Object.values(PRESET).flatMap(p => p[2].split(',')));
const out = courses.map(c => {
  const dept = c.no.split(' ')[0], t = tags.get(c.no) || tags.get(c.same) || (allCore.has(c.no) ? { topics: [], skills: [], styles: [] } : null);
  if (!t) throw new Error('No tags for ' + c.no);
  const humanities = (['GS', 'HSS'].includes(dept) || ['BITS F214', 'BITS F226', 'BITS F385'].includes(c.no)) && !notInPool.has(c.no);
  return { ...c, dept, humanities, institute: required.has(c.no), core: allCore.has(c.no), own: ['CHE F315', 'CE F416'].includes(c.no) || undefined, odd: both.has(c.no) || both.has(c.same) || undefined, past: past.get(c.no) ?? past.get(c.same), prereq: pre.get(c.no) ?? pre.get(c.same) ?? null, tags: t };
});
const db = {
  id: 'pilani-2025-26-2', campus: 'Pilani', semester: 'Second Semester 2025-26', target: 'Second Semester 2026-27',
  source: { title: 'Timetable, Second Semester 2025-26 (3 March 2026)', url: 'https://academic.bits-pilani.ac.in/Downloads/Time-Table/Timetable_03_Mar_2026.pdf' },
  structure: { title: 'Details of Programmes', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf' },
  prereqs: { title: 'Prerequisites list (22 November 2025)', url: 'https://academic.bits-pilani.ac.in/Downloads/Pre-requisite_Website_22-11-2025.pdf' },
  curve: { title: 'The Curve', url: 'https://curve.thepilani.online' },
  odd: { title: 'Timetable, First Semester 2026-27 (17 August 2026)', url: 'https://academic.bits-pilani.ac.in/Downloads/Time-Table/Timetable_17_Aug_2026_4fdfacd4-f4d2-4008-b8d7-5f9f8de95a1e.pdf', only: oddOnly },
  dels: { url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf', ...dels },
  projects,
  names: NAMES, equal: EQUAL, first: FIRST.split(','),
  branches: Object.fromEntries(Object.entries(PRESET).map(([k, [name, depts, preset, note]]) => [k, { name, depts, preset: preset.split(','), before: ['MATH F211', ...SECOND[k].split(',')], ...(note && { note }) }])),
  courses: out
};
// One course per line keeps diffs readable.
const { courses: cs, ...rest } = db;
writeFileSync(new URL('../data/pilani-2025-26-2.json', here), JSON.stringify(rest).slice(0, -1) + ',"courses":[\n' + cs.map(c => JSON.stringify(c)).join(',\n') + '\n]}\n');
console.log(out.length, 'courses,', out.reduce((n, c) => n + c.sections.length, 0), 'sections');
