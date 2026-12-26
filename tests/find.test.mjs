import test from 'node:test'; import assert from 'node:assert/strict'; import { findCourses, when } from '../js/engine.js';
const l = [{ no: 'HSS F343', title: 'Professional Ethics' }, { no: 'GS F232', title: 'Introductory Psychology' }, { no: 'HSS F328', title: 'Human Resource Development' }, { no: 'GS F9', title: 'Science & Ethics' }, { no: 'GS F8', title: 'Ethics of Data' }], f = q => findCourses(l, q).map(c => c.no);
test('typing a name or ID finds the course', () => {
  assert.deepEqual(f(''), l.map(c => c.no)); assert.deepEqual(f('eth'), ['GS F8', 'HSS F343', 'GS F9']); assert.deepEqual(f('prof eth'), ['HSS F343']); assert.deepEqual(f('hssf343'), ['HSS F343']); assert.deepEqual(f('gs f2'), ['GS F232']); assert.deepEqual(f('science and'), ['GS F9']); assert.deepEqual(f('chology'), ['GS F232']); assert.deepEqual(f('zzz'), []);
});
test('exam dates read as words, in the academic year 2026-27', () => { assert.equal(when('09/03 AN1'), 'Tue 9 Mar, afternoon'); assert.equal(when('15/05 FN'), 'Sat 15 May, morning'); assert.equal(when('10/10 FN2', true), 'Sat 10 Oct, morning (FN2)'); assert.equal(when(null), 'not listed'); });
