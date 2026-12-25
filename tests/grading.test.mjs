import test from 'node:test'; import assert from 'node:assert/strict'; import { pastScore as s } from '../js/grading.js';
test('past grades: higher is better, few semesters count for less, no record means no score', () => {
  assert.equal(s(undefined), null); assert.equal(s({ g: null, up: null, n: 1 }), null);
  assert.ok(s({ g: 'A', up: null, n: 1 }) > s({ g: 'C', up: null, n: 1 })); assert.ok(s({ g: 'A', up: 5, n: 3 }) > s({ g: 'A', up: 5, n: 1 })); assert.equal(s({ g: 'C', up: 45, n: 1 }), s({ g: 'C', up: 45, n: 3 }));
});
