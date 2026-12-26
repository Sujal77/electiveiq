import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.matchMedia = () => ({ matches: false }); const { SCENES, WEEK } = await import('../js/motion.js'); import * as E from '../js/engine.js'; import { CAREERS } from '../js/taxonomy.js';
const db = JSON.parse(readFileSync(new URL('../data/pilani-2026-27-2.json', import.meta.url))), C = n => db.courses.find(c => c.no === n), me = db.branches.A4.preset.map(C);
test('the start page only shows electives that really fit Mechanical 2-2 and suit the goal', () => {
  const cell = {}; for (const [no, cr, d, h, len = 1] of WEEK) for (let i = 0; i < len; i++) { cell[d + '-' + (h + i)] = no; assert.equal(C(no).U, cr); assert.ok(C(no).sections.some(s => s.slots.some(q => q.d === d && q.h === h + i)), no + d + h); }
  for (const s of SCENES) {
    assert.ok(CAREERS.some(c => c.name === s.career), s.career); const p = { priority: 'skills', cgpa: 7.5, career: s.career, strengths: [], year: 2 }, cs = s.picks.map(x => C(x[1])), all = [...me, ...cs]; assert.ok(E.solve(all).ok); assert.deepEqual(E.examClashes(all), []);
    for (const [t, no, , cr, days, h] of s.picks) { const c = C(no); assert.equal(c.U, cr); assert.equal(E.electiveType(c, 'A4', db), t, no); assert.notEqual(E.prereqStatus(c, 'A4', db).state, 'missing'); assert.deepEqual(c.sections[0].slots.map(q => q.d + '-' + q.h), days.map(d => d + '-' + h), no); days.forEach(d => assert.equal(cell[d + '-' + h], undefined, no)); assert.ok(E.scoreCourse(c, p, []).score >= 60, no + ' ' + E.scoreCourse(c, p, []).score); }
  }
});
