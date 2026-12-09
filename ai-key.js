// ai-key.js — "bring your own AI key" for playlist names and track tagging.
//
// Each user picks one provider and pastes their own key, so the site never pays
// for AI. Gemini, Groq and OpenRouter have free keys (no card); Claude is paid.
// Anthropic does not let third-party apps use a Claude subscription, so Claude
// needs a Console API key. Keys are encrypted at rest (AES-256-GCM, key derived
// from AI_KEY_SECRET or SESSION_SECRET), never returned to the browser (only the
// last 4 characters), and only ever sent to the provider the user chose.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, 'ai-keys.json');

// Model names are env-configurable because free tiers rotate their models.
const PROVIDERS = {
  gemini:     { name: 'Gemini',     free: true,  re: /^AIza[A-Za-z0-9_-]{30,60}$/,        base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: process.env.AI_MODEL_GEMINI || 'gemini-2.5-flash' },
  groq:       { name: 'Groq',       free: true,  re: /^gsk_[A-Za-z0-9]{20,100}$/,         base: 'https://api.groq.com/openai/v1',                          model: process.env.AI_MODEL_GROQ || 'llama-3.3-70b-versatile' },
  openrouter: { name: 'OpenRouter', free: true,  re: /^sk-or-[A-Za-z0-9_-]{20,200}$/,     base: 'https://openrouter.ai/api/v1',                            model: process.env.AI_MODEL_OPENROUTER || 'meta-llama/llama-3.3-70b-instruct:free' },
  anthropic:  { name: 'Claude',     free: false, re: /^sk-ant-[A-Za-z0-9_-]{20,300}$/,    base: 'https://api.anthropic.com',                               model: process.env.NAMING_CLAUDE_MODEL || 'claude-haiku-5-5' },
};

function secret() {
  const s = process.env.AI_KEY_SECRET || process.env.SESSION_SECRET;
  if (!s) throw new Error('AI_KEY_SECRET (or SESSION_SECRET) must be set to store API keys.');
  return crypto.scryptSync(s, 'retrochung-ai-key-v1', 32);
}
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (_) { return {}; } };
const save = d => fs.writeFileSync(FILE, JSON.stringify(d), { mode: 0o600 });

function encrypt(plain) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', secret(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), ct].map(b => b.toString('base64')).join('.');
}
function decrypt(blob) {
  const [iv, tag, ct] = blob.split('.').map(s => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', secret(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}

// Returns {provider, key} for the user's saved key, or null (none saved / can't be decrypted).
function get(userId) {
  const rec = load()[userId];
  if (!rec) return null;
  try { return { provider: PROVIDERS[rec.provider] ? rec.provider : 'anthropic', key: decrypt(rec.enc) }; } catch (_) { return null; }
}
function info(userId) {
  const rec = load()[userId];
  if (!rec) return { set: false };
  const provider = PROVIDERS[rec.provider] ? rec.provider : 'anthropic';
  return { set: true, provider, name: PROVIDERS[provider].name, last4: rec.last4 };
}
function put(userId, provider, key) {
  const d = load();
  d[userId] = { provider, enc: encrypt(key), last4: key.slice(-4), savedAt: new Date().toISOString() };
  save(d);
}
function remove(userId) {
  const d = load();
  delete d[userId];
  save(d);
}

class AiKeyError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// One completion with the user's key. Throws AiKeyError('rejected'|'credits'|'limit'|'failed').
async function ask(cred, prompt, maxTokens = 600) {
  const p = PROVIDERS[cred.provider];
  if (!p) throw new AiKeyError('failed', 'Unknown AI provider.');
  const anthropic = cred.provider === 'anthropic';
  let res;
  try {
    res = await fetch(anthropic ? `${p.base}/v1/messages` : `${p.base}/chat/completions`, {
      method: 'POST',
      headers: anthropic
        ? { 'content-type': 'application/json', 'x-api-key': cred.key, 'anthropic-version': '2023-06-01' }
        : { 'content-type': 'application/json', authorization: `Bearer ${cred.key}` },
      body: JSON.stringify({ model: p.model, max_tokens: maxTokens, temperature: 0.9, messages: [{ role: 'user', content: prompt }], ...(cred.provider === 'gemini' ? { reasoning_effort: 'none' } : {}) }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) { throw new AiKeyError('failed', `Could not reach ${p.name}.`); }
  const body = await res.json().catch(() => ({}));
  const msg = String((body && body.error && (body.error.message || body.error)) || (Array.isArray(body) && body[0]?.error?.message) || '');
  if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key|invalid.*key/i.test(msg))) throw new AiKeyError('rejected', `${p.name} rejected that key.`);
  if (res.status === 402 || /credit balance|insufficient (credits|funds)/i.test(msg)) throw new AiKeyError('credits', 'That key has no credits.');
  if (res.status === 429) throw new AiKeyError('limit', `${p.name} rate limit reached.`);
  if (!res.ok) throw new AiKeyError('failed', msg || `${p.name} error ${res.status}`);
  if (anthropic) return (body.content || []).map(c => c.text || '').join('');
  return (body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '';
}

const looksLikeKey = (provider, k) => !!PROVIDERS[provider] && typeof k === 'string' && PROVIDERS[provider].re.test(k.trim());

// Saves the key only after a tiny test call succeeds. A rate-limited key is still a valid key.
async function validateAndSave(userId, provider, rawKey) {
  const key = String(rawKey || '').trim();
  if (!PROVIDERS[provider]) throw new AiKeyError('failed', 'Unknown AI provider.');
  if (!looksLikeKey(provider, key)) throw new AiKeyError('format', `That does not look like a ${PROVIDERS[provider].name} key.`);
  try { await ask({ provider, key }, 'hi', 8); }
  catch (e) { if (e.code !== 'limit') throw e; }
  put(userId, provider, key);
}

module.exports = { get, info, remove, ask, validateAndSave, AiKeyError, PROVIDERS };
