import test from 'node:test'; import assert from 'node:assert/strict'; import { claims, isBits, locked, refuse, CLIENT_ID } from '../js/signin.js';
const id = 'x.apps.googleusercontent.com', ok = { aud: id, iss: 'https://accounts.google.com', exp: 2e9, email: 'f20250001@pilani.bits-pilani.ac.in', email_verified: true, hd: 'pilani.bits-pilani.ac.in' }, now = 1.8e12;
test('only BITS addresses count, from any campus', () => {
  for (const e of ['a@pilani.bits-pilani.ac.in', 'A.B@goa.bits-pilani.ac.in', 'a@hyderabad.bits-pilani.ac.in', 'a@bits-pilani.ac.in']) assert.ok(isBits(e), e);
  for (const e of ['a@gmail.com', 'a@bits-pilani.ac.in.evil.com', 'a@evilbits-pilani.ac.in', 'a@b@pilani.bits-pilani.ac.in', 'pilani.bits-pilani.ac.in', '', null]) assert.ok(!isBits(e), String(e));
});
test('a token is refused for the wrong site, issuer, time, domain or an unverified address', () => {
  assert.equal(refuse(ok, id, now), '');
  for (const c of [null, { ...ok, aud: 'other' }, { ...ok, iss: 'https://evil.com' }, { ...ok, exp: 1 }, { ...ok, email_verified: false }, { ...ok, hd: undefined }, { ...ok, email: 'a@gmail.com', hd: undefined }]) assert.ok(refuse(c, id, now));
});
test('tokens with names outside English are read, and broken ones are not', () => { const t = 'h.' + Buffer.from(JSON.stringify({ name: 'सुजल' })).toString('base64url') + '.s'; assert.equal(claims(t).name, 'सुजल'); assert.equal(claims('nope'), null); });
test('without a client ID the site stays open, and a set one has the right shape', () => { if (CLIENT_ID) assert.match(CLIENT_ID, /^\d+-\w+\.apps\.googleusercontent\.com$/); else assert.equal(locked(), false); });
