// ai-key.js — optional "bring your own Anthropic API key" for AI playlist names.
//
// Why an API key: Anthropic does not let third-party apps sign in with a Claude
// subscription, so a Console API key (pay per use, pennies per batch of names)
// is the supported way. Each user's key is encrypted at rest (AES-256-GCM, key
// derived from AI_KEY_SECRET or SESSION_SECRET), is never returned to the
// browser (only its last 4 characters), and is only ever sent to api.anthropic.com.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, 'ai-keys.json');
const MODEL = process.env.NAMING_CLAUDE_MODEL || 'claude-haiku-5-5';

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

// Returns the user's plaintext key, or null (none saved / can't be decrypted).
function get(userId) {
  const rec = load()[userId];
  if (!rec) return null;
  try { return decrypt(rec.enc); } catch (_) { return null; }
}
function info(userId) {
  const rec = load()[userId];
  return rec ? { set: true, last4: rec.last4 } : { set: false };
}
function put(userId, key) {
  const d = load();
  d[userId] = { enc: encrypt(key), last4: key.slice(-4), savedAt: new Date().toISOString() };
  save(d);
}
function remove(userId) {
  const d = load();
  delete d[userId];
  save(d);
}

class AiKeyError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// One Messages API call with the user's key. Throws AiKeyError('rejected'|'credits'|'failed').
async function ask(key, prompt, maxTokens = 600) {
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, temperature: 0.9, messages: [{ role: 'user', content: prompt }] }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) { throw new AiKeyError('failed', 'Could not reach Anthropic.'); }
  if (res.status === 401 || res.status === 403) throw new AiKeyError('rejected', 'Anthropic rejected that key.');
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = String(body?.error?.message || '');
    if (/credit balance/i.test(msg)) throw new AiKeyError('credits', 'That key has no credits.');
    throw new AiKeyError('failed', msg || `Anthropic error ${res.status}`);
  }
  return (body.content || []).map(c => c.text || '').join('');
}

const looksLikeKey = k => typeof k === 'string' && /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(k.trim());

// Saves the key only after a 1-token test call succeeds.
async function validateAndSave(userId, rawKey) {
  const key = String(rawKey || '').trim();
  if (!looksLikeKey(key)) throw new AiKeyError('format', 'That does not look like an Anthropic API key.');
  await ask(key, 'hi', 1);
  put(userId, key);
}

module.exports = { get, info, remove, ask, validateAndSave, AiKeyError, MODEL };
