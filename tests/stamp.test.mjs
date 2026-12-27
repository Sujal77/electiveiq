import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { stamped } from '../scripts/stamp.mjs';
test('index.html points at the current files (run npm run stamp)', () => assert.equal(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), stamped()));
import { execFileSync } from 'node:child_process'; import { readdirSync } from 'node:fs';
test('every script parses', () => { for (const f of readdirSync(new URL('../js/', import.meta.url))) execFileSync(process.execPath, ['--check', new URL('../js/' + f, import.meta.url).pathname], { stdio: 'pipe' }); });
