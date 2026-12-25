// Combines official timetable rows with ElectiveIQ's own tags. Run: npm run build:data
import { readFileSync, writeFileSync } from 'node:fs';
import { parseRows } from '../js/importer.js';
const here = new URL('.', import.meta.url);
const { courses, errors } = parseRows(readFileSync(new URL('timetable-rows.txt', here), 'utf8'));
if (errors.length) throw new Error(errors.join('\n'));
const tags = new Map(readFileSync(new URL('tags.txt', here), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => { const [n, t, s, y] = l.split('|'); return [n, { topics: t.split(' '), skills: s.split(' '), styles: y.split(' ') }]; }));
// GS F342 runs in this timetable but is missing from the document's Pool of Humanities courses.
const notInPool = new Set(['GS F342']);
const required = new Set(['BITS F225', 'ECON F211', 'MGTS F211']);
const out = courses.map(c => {
  const t = tags.get(c.no); if (!t) throw new Error('No tags for ' + c.no);
  const dept = c.no.split(' ')[0];
  const humanities = (['GS', 'HSS'].includes(dept) || ['BITS F214', 'BITS F226', 'BITS F385'].includes(c.no)) && !notInPool.has(c.no);
  return { ...c, dept, humanities, institute: required.has(c.no), prereq: null, tags: t };
});
const db = {
  id: 'pilani-2025-26-2', campus: 'Pilani', semester: 'Second Semester 2025-26', target: 'Second Semester 2026-27',
  source: { title: 'Timetable, Second Semester 2025-26 (3 March 2026)', url: 'https://academic.bits-pilani.ac.in/Downloads/Time-Table/Timetable_03_Mar_2026.pdf' },
  structure: { title: 'Details of Programmes', url: 'https://www.bits-pilani.ac.in/wp-content/uploads/DETAILS_OF_PROGRAMMES.pdf' },
  branches: {
    ME: { name: 'B.E. Mechanical', depts: ['ME'], core: ['ME F211','ME F212','ME F216','ME F217','ME F218','ME F219','ME F220','ME F221','ME F314','ME F315','ME F316','ME F317','ME F318','ME F319','ME F320','ME F341'], preset: ['ME F218','ME F219','ME F220','ME F221','ECON F211','BITS F225'] },
    CS: { name: 'B.E. Computer Science', depts: ['CS'], core: ['CS F214','CS F222','CS F213','CS F215','CS F212','CS F211','CS F241','CS F351','CS F372','CS F301','CS F342','CS F363','CS F364','CS F303'], preset: ['CS F211','CS F212','CS F241','ECON F211','BITS F225'] },
    OTHER: { name: 'Another branch', depts: [], core: [], preset: ['ECON F211', 'BITS F225'] }
  },
  courses: out
};
// One course per line keeps diffs readable.
const { courses: cs, ...rest } = db;
writeFileSync(new URL('../data/pilani-2025-26-2.json', here), JSON.stringify(rest).slice(0, -1) + ',"courses":[\n' + cs.map(c => JSON.stringify(c)).join(',\n') + '\n]}\n');
console.log(out.length, 'courses,', out.reduce((n, c) => n + c.sections.length, 0), 'sections');
