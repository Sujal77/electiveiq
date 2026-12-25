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
const allCore = new Set(Object.values(PRESET).flatMap(p => p[2].split(',')));
const out = courses.map(c => {
  const dept = c.no.split(' ')[0], t = tags.get(c.no) || tags.get(c.same) || (allCore.has(c.no) ? { topics: [], skills: [], styles: [] } : null);
  if (!t) throw new Error('No tags for ' + c.no);
  const humanities = (['GS', 'HSS'].includes(dept) || ['BITS F214', 'BITS F226', 'BITS F385'].includes(c.no)) && !notInPool.has(c.no);
  return { ...c, dept, humanities, institute: required.has(c.no), core: allCore.has(c.no), own: ['CHE F315', 'CE F416'].includes(c.no) || undefined, prereq: null, tags: t };
});
const db = {
  id: 'pilani-2025-26-2', campus: 'Pilani', semester: 'Second Semester 2025-26', target: 'Second Semester 2026-27',
  source: { title: 'Timetable, Second Semester 2025-26 (3 March 2026)', url: 'https://academic.bits-pilani.ac.in/Downloads/Time-Table/Timetable_03_Mar_2026.pdf' },
  structure: { title: 'Details of Programmes', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf' },
  branches: Object.fromEntries(Object.entries(PRESET).map(([k, [name, depts, preset, note]]) => [k, { name, depts, preset: preset.split(','), ...(note && { note }) }])),
  courses: out
};
// One course per line keeps diffs readable.
const { courses: cs, ...rest } = db;
writeFileSync(new URL('../data/pilani-2025-26-2.json', here), JSON.stringify(rest).slice(0, -1) + ',"courses":[\n' + cs.map(c => JSON.stringify(c)).join(',\n') + '\n]}\n');
console.log(out.length, 'courses,', out.reduce((n, c) => n + c.sections.length, 0), 'sections');
