// One storage interface, three backends: Claude artifact, Supabase, or this browser only.
// {kind, userId, profile(), saveProfile(p), watchReports(cb), saveReport(no,r), ask?(prompt,opts), signIn?, signOut?}
import { SUPABASE_URL, SUPABASE_ANON_KEY, SEMESTER } from './config.js';
const KEY = 'electiveiq.v1';
export const local = {
  read() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be blocked */ } }
};
const browserOnly = () => {
  const K = KEY + '.reports', get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
  let cb = () => {};
  const emit = () => cb(Object.fromEntries(Object.entries(get()).map(([no, r]) => [no, [{ ...r, mine: true }]])));
  return { kind: 'browser', userId: null, profile: async () => null, saveProfile: async () => {}, watchReports(f) { cb = f; emit(); }, async saveReport(no, r) { const a = get(); if (r) a[no] = r; else delete a[no]; localStorage.setItem(K, JSON.stringify(a)); emit(); } };
};

async function claudeStore() {
  const [db, user, sample] = await Promise.all(['db', 'user', 'sample'].map(n => window.claude.use(n).catch(() => null)));
  const id = user ? await user.id().catch(() => null) : null;
  const base = db && id ? null : browserOnly();
  const ask = sample ? (messages, o) => sample(messages, { ...o, cache: false }) : null;
  if (base) return { ...base, ask };
  const mine = db.doc('reports/' + id), prof = db.doc(`data/users/${id}/profile`);
  let own = null;
  return {
    kind: 'claude', userId: id, ask,
    async profile() { const s = await prof.get(); return s.exists ? s.data() : null; },
    saveProfile: p => prof.set(p),
    watchReports(cb, fail) {
      db.collection('reports').onSnapshot(s => {
        const out = {};
        for (const d of s.docs) { const c = d.data().courses || {}; if (d.id === id && !s.metadata?.fromCache) own = c; for (const no in c) (out[no] ||= []).push({ ...c[no], mine: d.id === id }); }
        cb(out);
      }, fail);
    },
    async saveReport(no, r) {
      if (own === null) { const s = await mine.get(); own = s.exists ? s.data().courses || {} : {}; }
      const next = { ...own }; if (r) next[no] = r; else delete next[no];
      await mine.set({ courses: next }); own = next;
    }
  };
}

async function supabaseStore() {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { session } } = await sb.auth.getSession(), uid = session?.user?.id || null;
  const must = ({ data, error }) => { if (error) throw error; return data; };
  return {
    kind: 'supabase', userId: uid, email: session?.user?.email,
    signIn: () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } }),
    signOut: () => sb.auth.signOut().then(() => location.reload()),
    async database() { return must(await sb.rpc('semester_json', { sem: SEMESTER })); },
    async profile() { return uid ? must(await sb.from('profiles').select('data').eq('user_id', uid).maybeSingle())?.data || null : null; },
    async saveProfile(p) { if (uid) must(await sb.from('profiles').upsert({ user_id: uid, data: p })); },
    async watchReports(cb, fail) {
      this.reload = async () => { try { const out = {}; for (const r of must(await sb.from('public_reports').select('*'))) (out[r.course_no] ||= []).push(r); cb(out); } catch (e) { fail?.(e); } };
      await this.reload();
    },
    async saveReport(no, r) {
      if (!uid) throw new Error('Sign in first');
      must(r ? await sb.from('reports').upsert({ user_id: uid, course_no: no, ...r }, { onConflict: 'user_id,course_no' }) : await sb.from('reports').delete().eq('user_id', uid).eq('course_no', no));
      await this.reload();
    },
    ask: uid ? async messages => {
      const { data: { session: s } } = await sb.auth.getSession();
      const r = await fetch('/api/advisor', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + s.access_token }, body: JSON.stringify({ messages }) });
      if (!r.ok) throw new Error('The advisor service is not available'); return r.json();
    } : null
  };
}
export async function openStore() {
  try { if (SUPABASE_URL) return await supabaseStore(); if (window.claude?.use) return await claudeStore(); } catch (e) { console.warn('Falling back to browser storage', e); }
  return browserOnly();
}
