// Vercel function. Checks the Supabase session, then asks Claude. The prompt already carries the engine's facts (js/advisor.js).
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { SUPABASE_URL, SUPABASE_ANON_KEY, ANTHROPIC_API_KEY, ANTHROPIC_MODEL = 'claude-sonnet-5-6' } = process.env;
  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, authorization: req.headers.authorization || '' } });
  const user = who.ok ? await who.json() : null;
  if (!/@([a-z]+\.)?bits-pilani\.ac\.in$/i.test(user?.email || '')) return res.status(401).json({ error: 'Sign in with your BITS account' });
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || !messages.length || messages.length > 10 || messages.some(m => !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') || JSON.stringify(messages).length > 60000) return res.status(400).json({ error: 'Bad request' });
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 1000, messages }) });
  if (!r.ok) return res.status(502).json({ error: 'The advisor is unavailable' });
  const d = await r.json(); res.json({ text: d.content.filter(b => b.type === 'text').map(b => b.text).join('') });
}
