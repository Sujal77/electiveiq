import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const J = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url))), a = J('about').courses;
test('every course says what it is, briefly, and never lists topics it does not have', () => {
  for (const f of ['pilani-2025-26-2', 'pilani-2026-27-1']) for (const c of J(f).courses) { const [intro, topics, extra, curve] = a[c.no] || []; assert.ok(extra?.length > 50 && /[.?!]$/.test(extra), c.no); assert.ok(curve === 0 || curve === 1); if (c.past && !c.same) assert.equal(curve, 1, 'grades without a page: ' + c.no); assert.ok(intro && intro.length < 190 && /[.?]$/.test(intro), c.no); assert.ok(!topics.length || topics.length >= 2, c.no); assert.ok(topics.every(t => t && t.length < 70), c.no); }
  for (const n of ['ECON F241', 'MATH F242', 'HSS F324', 'BITS F332']) assert.equal(a[n][1].length, 0);
});
