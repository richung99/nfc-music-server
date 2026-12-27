// ai-key.js — "bring your own AI key" for playlist names and track tagging.
//
// Each user picks one provider and pastes their own key, so the site never pays
// for AI. Gemini, Groq and OpenRouter have free keys (no card); Claude is paid.
// Anthropic does not let third-party apps use a Claude subscription, so Claude
// needs a Console API key. Keys are encrypted at rest (AES-256-GCM, key derived
// from AI_KEY_SECRET or SESSION_SECRET), never returned to the browser (only the
// last 4 characters), and only ever sent to the provider the user chose.
const crypto = require('crypto');

const auth = require('./auth');

// Model names are env-configurable because free tiers rotate their models.
const PROVIDERS = {
  // Google's keys used to start AIza; since May 2026 AI Studio hands out AQ. keys, which only work on its own (native) API, not the
  // OpenAI-style one. New projects can't use the 2.5 models, and which models are free changes, so the first that answers is used.
  gemini:     { name: 'Gemini',     free: true,  re: /^(AIza[A-Za-z0-9_-]{30,60}|AQ\.[A-Za-z0-9._-]{20,300})$/, base: 'https://generativelanguage.googleapis.com/v1beta', models: [process.env.AI_MODEL_GEMINI, 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-lite-latest'].filter(Boolean) },
  groq:       { name: 'Groq',       free: true,  re: /^gsk_[A-Za-z0-9]{20,100}$/,         base: 'https://api.groq.com/openai/v1',                          models: [process.env.AI_MODEL_GROQ, 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'].filter(Boolean), extra: { reasoning_effort: 'low' } },
  openrouter: { name: 'OpenRouter', free: true,  re: /^sk-or-[A-Za-z0-9_-]{20,200}$/,     base: 'https://openrouter.ai/api/v1',                            models: [process.env.AI_MODEL_OPENROUTER, 'openai/gpt-oss-120b:free', 'meta-llama/llama-3.3-70b-instruct:free', 'openrouter/free'].filter(Boolean) },
  anthropic:  { name: 'Claude',     free: false, re: /^sk-ant-[A-Za-z0-9_-]{20,300}$/,    base: 'https://api.anthropic.com',                               model: process.env.NAMING_CLAUDE_MODEL || 'claude-haiku-5-5' },
};

function secret() {
  const s = process.env.AI_KEY_SECRET || process.env.SESSION_SECRET;
  if (!s) throw new Error('AI_KEY_SECRET (or SESSION_SECRET) must be set to store API keys.');
  return crypto.scryptSync(s, 'retrochung-ai-key-v1', 32);
}
// Kept in the account record, which also travels in the user's own sealed cookie, so a key survives the host wiping
// its disk (see auth.js). `at` lets the newer of two copies win; a removed key leaves just the time it was removed.
const recordOf = userId => { const u = auth.findUserById(userId); return u && u.ai && u.ai.enc ? u.ai : null; };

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
  const rec = recordOf(userId);
  if (!rec) return null;
  try { return { provider: PROVIDERS[rec.provider] ? rec.provider : 'anthropic', key: decrypt(rec.enc) }; } catch (_) { return null; }
}
function info(userId) {
  const rec = recordOf(userId);
  if (!rec) return { set: false };
  const provider = PROVIDERS[rec.provider] ? rec.provider : 'anthropic';
  return { set: true, provider, name: PROVIDERS[provider].name, last4: rec.last4 };
}
const put = (userId, provider, key) => auth.saveAi(userId, { provider, enc: encrypt(key), last4: key.slice(-4), at: Date.now() });
const remove = userId => auth.saveAi(userId, { at: Date.now() });

class AiKeyError extends Error { constructor(code, msg, status) { super(msg); this.code = code; this.status = status; } }

async function post(p, url, headers, payload) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(payload), signal: AbortSignal.timeout(60000) });
  } catch (e) { throw new AiKeyError('failed', `Could not reach ${p.name}.`); }
  const body = await res.json().catch(() => ({}));
  const err = Array.isArray(body) ? body[0] && body[0].error : body && body.error;
  const msg = String((err && (err.message || err)) || ''), is = (code, text) => new AiKeyError(code, text, res.status);
  if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key|invalid.*key|authentication credential/i.test(msg))) throw is('rejected', msg || `${p.name} rejected that key.`);
  if (res.status === 402 || /credit balance|insufficient (credits|funds)/i.test(msg)) throw is('credits', 'That key has no credits.');
  if (res.status === 404 || /no longer available|decommissioned|model_not_found|no endpoints found/i.test(msg)) throw is('model', msg || 'No such model.');
  if (res.status === 429) throw is('limit', msg || `${p.name} rate limit reached.`);
  if (!res.ok) throw is('failed', msg || `${p.name} error ${res.status}`);
  return body;
}

// Providers retire models and move free allowances around, so each has a short list and the first that answers is used.
async function firstThatWorks(models, call) {
  let last;
  for (const model of models) {
    try { return await call(model); }
    catch (e) {
      if (e.code !== 'model' && e.code !== 'limit') throw e;
      if (!last || e.code === 'limit') last = e;
    }
  }
  throw last;
}

// One completion with the user's key. Throws AiKeyError('rejected'|'credits'|'limit'|'model'|'failed').
// These models think before they answer and that counts towards the limit, so they get plenty of room on top of the answer.
async function ask(cred, prompt, maxTokens = 600) {
  const p = PROVIDERS[cred.provider], room = maxTokens + 4000, messages = [{ role: 'user', content: prompt }];
  if (!p) throw new AiKeyError('failed', 'Unknown AI provider.');
  if (cred.provider === 'anthropic') {
    const body = await post(p, `${p.base}/v1/messages`, { 'x-api-key': cred.key, 'anthropic-version': '2023-06-01' }, { model: p.model, max_tokens: maxTokens, temperature: 0.9, messages });
    return (body.content || []).map(c => c.text || '').join('');
  }
  if (cred.provider === 'gemini') return firstThatWorks(p.models, async model => {
    const body = await post(p, `${p.base}/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': cred.key },
      { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: room } });
    const c = body.candidates && body.candidates[0];
    return ((c && c.content && c.content.parts) || []).filter(x => !x.thought).map(x => x.text || '').join('');
  });
  return firstThatWorks(p.models, async model => {
    const body = await post(p, `${p.base}/chat/completions`, { authorization: `Bearer ${cred.key}` }, { model, max_tokens: room, messages, ...p.extra });
    return (body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content) || '';
  });
}

const looksLikeKey = (provider, k) => !!PROVIDERS[provider] && typeof k === 'string' && PROVIDERS[provider].re.test(k.trim());

// Saves the key only after a tiny test call succeeds. A rate-limited key is still a valid key.
async function validateAndSave(userId, provider, rawKey) {
  const key = String(rawKey || '').replace(/[\s"'\u200b-\u200d\ufeff]/g, ''); // copied keys pick up line breaks and quotes
  if (!PROVIDERS[provider]) throw new AiKeyError('failed', 'Unknown AI provider.');
  if (!looksLikeKey(provider, key)) throw new AiKeyError('format', `That does not look like a ${PROVIDERS[provider].name} key.`);
  try { await ask({ provider, key }, 'hi', 8); }
  catch (e) {
    if (e.code === 'rejected') e.hint = `${key.length} LONG, ENDS ${key.slice(-4)}`; // shows whether it was cut off when copied
    if (e.code !== 'limit') throw e;
  }
  put(userId, provider, key);
}

module.exports = { get, info, remove, ask, validateAndSave, AiKeyError, PROVIDERS };
