// Sign in with Google, for BITS accounts only. The site has no server, so this is a front door and not a lock on the data:
// the course data and this code are public in the repository. Nothing about the student is sent anywhere by us.

/** The web client ID from Google Cloud. It is public by design. While it is empty the site is open to everyone. */
export const CLIENT_ID = '';
const KEY = 'electiveiq.me', DAYS = 30, SRC = 'https://accounts.google.com/gsi/client';

/** 'f20250001@pilani.bits-pilani.ac.in' and the other campuses. */
export const isBits = email => /^[^@\s]+@([a-z]+\.)?bits-pilani\.ac\.in$/i.test(email || '');
/** What an ID token says about its owner. */
export function claims(token) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return null; }
}
/** '' when the token may come in, else what to tell the person. */
export function refuse(c, id, now = Date.now()) {
  if (!c || c.aud !== id || !/^(https:\/\/)?accounts\.google\.com$/.test(c.iss) || c.exp * 1000 < now) return 'That sign-in didn’t work. Please try again.';
  if (!isBits(c.email) || !c.email_verified || !isBits('x@' + (c.hd || ''))) return `${c.email} isn’t a BITS account. Choose your BITS email instead.`;
  return '';
}
const store = { get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set: v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* storage may be blocked */ } } };
let here = store.get();
/** The person who is signed in, or null. */
export const me = () => (here && isBits(here.email) && Date.now() - here.at < DAYS * 864e5 ? here : null);
export const locked = () => !!CLIENT_ID && !me();
export function signOut() { here = null; store.set(null); globalThis.google?.accounts?.id.disableAutoSelect(); }

let loading;
const library = () => loading ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = ok; s.onerror = () => { loading = null; s.remove(); no(new Error('blocked')); }; document.head.append(s); });
/** Puts Google's button in `box`. `done` runs after a BITS account signs in; `say` shows a message. */
export async function button(box, done, say) {
  if (!box || box.dataset.on) return; box.dataset.on = 1;
  try { await library(); } catch { delete box.dataset.on; return say('Google sign-in didn’t load. Check your connection or ad blocker, then reload the page.'); }
  if (!box.isConnected) return;
  google.accounts.id.initialize({ client_id: CLIENT_ID, callback: r => { const c = claims(r.credential), no = refuse(c, CLIENT_ID); if (no) { google.accounts.id.disableAutoSelect(); return say(no); } here = { email: c.email.toLowerCase(), name: c.name || '', at: Date.now() }; store.set(here); done(here); } });
  google.accounts.id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', width: Math.min(390, Math.round(box.getBoundingClientRect().width) || 300) });
}
