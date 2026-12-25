// data/<semester>.json -> supabase/seed.sql. Run: npm run build:seed
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), d = JSON.parse(readFileSync(new URL('../data/pilani-2025-26-2.json', here)));
const q = v => v == null ? 'null' : typeof v === 'boolean' || typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const arr = a => a.length ? `array[${a.map(q)}]` : `'{}'`, js = o => q(JSON.stringify(o)) + '::jsonb', camp = d.campus.toLowerCase();
const ins = (t, cols, rows, key, upd) => `insert into ${t} (${cols}) values\n${rows.map(r => `(${r.join(',')})`).join(',\n')}\non conflict (${key}) do ${upd ? 'update set ' + upd.map(c => `${c}=excluded.${c}`) : 'nothing'};\n`;
writeFileSync(new URL('../supabase/seed.sql', here), [
  ins('campuses', 'id,name', [[q(camp), q(d.campus)]], 'id'),
  ins('branches', 'campus_id,id,name,depts,core,preset', Object.entries(d.branches).map(([k, b]) => [q(camp), q(k), q(b.name), arr(b.depts), arr(b.core), arr(b.preset)]), 'campus_id,id', ['name', 'depts', 'core', 'preset']),
  ins('semesters', 'id,campus_id,name,target,source,structure', [[q(d.id), q(camp), q(d.semester), q(d.target), js(d.source), js(d.structure)]], 'id', ['target', 'source']),
  ins('offerings', 'semester_id,course_no,title,dept,l,p,u,humanities,institute,midsem,compre', d.courses.map(c => [d.id, c.no, c.title, c.dept, c.L, c.P, c.U, c.humanities, c.institute, c.midsem, c.compre].map(q)), 'semester_id,course_no', ['title', 'midsem', 'compre']),
  ins('sections', 'semester_id,course_no,id,kind,instructor,room,slots', d.courses.flatMap(c => c.sections.map(s => [...[d.id, c.no, s.id, s.kind, s.instructor, s.room].map(q), js(s.slots)])), 'semester_id,course_no,id', ['instructor', 'room', 'slots']),
  ins('course_tags', 'course_no,topics,skills,styles', d.courses.map(c => [q(c.no), arr(c.tags.topics), arr(c.tags.skills), arr(c.tags.styles)]), 'course_no', ['topics', 'skills', 'styles'])
].join('\n'));
