// auth.js — invite-gated accounts + sessions for the multi-tenant deployment.
//
// Storage: two flat JSON files (matches this project's existing convention —
// gacha-state.json, saved-playlists.json, discoveries.json are all plain
// JSON on disk). Fine at invite-only scale; swap for a real DB if this ever
// needs to handle concurrent writes at volume.
//
//   users.json   — [{ id, email, passHash, salt, createdAt, storageBytes }]
//   invites.json — [{ code, createdAt, usedBy, usedAt, note }]
//
// Passwords are hashed with Node's built-in scrypt (no extra native
// dependency, no bcrypt compile step needed on the droplet).

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

const USERS_FILE   = path.join(__dirname, 'users.json');
const INVITES_FILE = path.join(__dirname, 'invites.json');

const SCRYPT_KEYLEN = 64;

function loadJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); }
  catch (e) { return fallback; }
}
function saveJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function loadUsers()   { return loadJSON(USERS_FILE, []); }
function saveUsers(u)  { saveJSON(USERS_FILE, u); }
function loadInvites() { return loadJSON(INVITES_FILE, []); }
function saveInvites(i){ saveJSON(INVITES_FILE, i); }

// ─── Password hashing ─────────────────────────────────────────────────────────
function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHash) {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ─── Invite codes ─────────────────────────────────────────────────────────────
// Generate with: node tools/create-invite.js ["note"]
function createInvite(note) {
  const invites = loadInvites();
  const code = crypto.randomBytes(5).toString('hex'); // 10-char code
  invites.push({ code, createdAt: new Date().toISOString(), usedBy: null, usedAt: null, note: note || '' });
  saveInvites(invites);
  return code;
}
function findUnusedInvite(code) {
  const invites = loadInvites();
  return invites.find(i => i.code === code && !i.usedBy) || null;
}
function markInviteUsed(code, userId) {
  const invites = loadInvites();
  const inv = invites.find(i => i.code === code);
  if (inv) { inv.usedBy = userId; inv.usedAt = new Date().toISOString(); saveInvites(invites); }
}

// ─── Users ────────────────────────────────────────────────────────────────────
function findUserByEmail(email) {
  return loadUsers().find(u => u.email.toLowerCase() === String(email).toLowerCase()) || null;
}
function findUserById(id) {
  return loadUsers().find(u => u.id === id) || null;
}
function findUserByGoogleId(googleId) {
  return loadUsers().find(u => u.googleId === googleId) || null;
}

// ─── Guest list ───────────────────────────────────────────────────────────────
// The owner invites and removes people inside the app; see guests.js. It is asked
// on every request, so a removed guest is out straight away.
const cleanEmail = e => {
  const [name, host] = String(e || '').trim().toLowerCase().split('@');
  if (!host) return '';
  // Gmail ignores dots and anything after a plus
  return /^(gmail|googlemail)\.com$/.test(host) ? `${name.split('+')[0].replace(/\./g, '')}@gmail.com` : `${name}@${host}`;
};
let gate = null;
const setGate = g => { gate = g; };
const check = user => (gate ? gate.check(user) : user.pass || {});
function savePass(userId, pass) {
  const users = loadUsers(), user = users.find(u => u.id === userId);
  if (!user) return;
  user.pass = pass;
  saveUsers(users);
}
function saveAi(userId, ai) {
  const users = loadUsers(), user = users.find(u => u.id === userId);
  if (!user) return;
  user.ai = ai;
  saveUsers(users);
}
// Both secrets go in, so a short SESSION_SECRET can't be guessed from a cookie or a link.
const serverSecret = `${process.env.SESSION_SECRET || 'dev-only-insecure-secret'}:${process.env.GOOGLE_CLIENT_SECRET || ''}`;

// ─── Staying signed in ────────────────────────────────────────────────────────
// The host wipes local files and memory on every deploy, which used to sign
// everyone out. So the browser keeps its own account record (Drive link included)
// in a cookie only this server can read: AES-256-GCM, key from the server's secrets,
// never visible to page scripts. After a wipe the record is put back from there.
const REMEMBER = 'rc_me', REMEMBER_MS = 365 * 24 * 60 * 60 * 1000;
const rememberKey = crypto.createHash('sha256').update('rc-remember:' + serverSecret).digest();
const fingerprint = user => crypto.createHash('sha256').update(JSON.stringify([user.id, user.googleId, user.email, user.name, user.picture, user.drive || null, user.pass || null, user.ai || null])).digest('base64url').slice(0, 16);
function seal(user) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', rememberKey, iv);
  const { id, googleId, email, name, picture, createdAt, drive, pass, ai } = user;
  const body = Buffer.concat([c.update(JSON.stringify({ user: { id, googleId, email, name, picture, createdAt, drive, pass, ai }, at: Date.now() })), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
function unseal(text) {
  try {
    const b = Buffer.from(String(text), 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', rememberKey, b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const o = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
    return o.user && /^u-[0-9a-f]{16}$/.test(o.user.id) && o.user.googleId && Date.now() - o.at < REMEMBER_MS ? o : null;
  } catch (e) { return null; }
}
const readCookie = (req, name) => { const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)').exec(req.headers.cookie || ''); return m ? m[1] : null; };
const cookieOpts = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === '1' || /^https:/.test(process.env.BASE_URL || ''), path: '/' });
function remember(res, user) { res.cookie(REMEMBER, seal(user), { ...cookieOpts(), maxAge: REMEMBER_MS }); }
function forget(res) { res.clearCookie(REMEMBER, cookieOpts()); }
// Puts a wiped account back. If another of their devices already did, that record stays.
function restoreUser(saved) {
  const known = findUserByGoogleId(saved.googleId);
  if (known) return known;
  const users = loadUsers();
  users.push(saved);
  saveUsers(users);
  fs.mkdirSync(path.join(__dirname, 'music', saved.id), { recursive: true });
  return saved;
}
// Someone may link Drive or add an AI key on one device while another still carries an older copy: the newer one wins.
function mergeNewer(user, saved) {
  let changed = false;
  for (const k of ['drive', 'ai']) if (((saved[k] && saved[k].at) || 0) > ((user[k] && user[k].at) || 0)) { user[k] = saved[k]; changed = true; }
  if (!changed) return;
  const users = loadUsers(), i = users.findIndex(u => u.id === user.id);
  if (i >= 0) { users[i] = user; saveUsers(users); }
}

// ─── Google sign-in ───────────────────────────────────────────────────────────
// Google proves who someone is; the guest list above decides whether they get in.
function findOrCreateGoogleUser({ googleId, email, name, picture }) {
  let user = findUserByGoogleId(googleId);
  if (user) {
    // Keep profile fields fresh (name/picture/email can change on Google's side).
    user.email = email || user.email;
    user.name = name || user.name;
    user.picture = picture || user.picture;
    const users = loadUsers();
    const idx = users.findIndex(u => u.id === user.id);
    users[idx] = user;
    saveUsers(users);
    return user;
  }

  user = {
    id: 'u-' + crypto.randomBytes(8).toString('hex'),
    googleId,
    email: String(email || '').toLowerCase(),
    name: name || '',
    picture: picture || '',
    createdAt: new Date().toISOString(),
    drive: null, // { refreshToken, folderId, folderName }
  };
  const users = loadUsers();
  users.push(user);
  saveUsers(users);

  fs.mkdirSync(path.join(__dirname, 'music', user.id), { recursive: true });

  return user;
}

// ─── Drive linking ────────────────────────────────────────────────────────────
function saveDriveRefreshToken(userId, refreshToken) {
  const users = loadUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return;
  user.drive = user.drive || {};
  user.drive.refreshToken = refreshToken;
  user.drive.at = Date.now();
  saveUsers(users);
}
// The link stopped working: forget the token (the chosen folder is kept for when they reconnect).
function clearDriveRefreshToken(userId) {
  const users = loadUsers();
  const user = users.find(u => u.id === userId);
  if (!user || !user.drive) return;
  delete user.drive.refreshToken;
  user.drive.at = Date.now();
  saveUsers(users);
}
function saveDriveFolder(userId, folderId, folderName) {
  const users = loadUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return;
  user.drive = user.drive || {};
  user.drive.folderId = folderId;
  user.drive.folderName = folderName;
  user.drive.at = Date.now();
  saveUsers(users);
}

function createUser(email, password, inviteCode) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('A valid email is required.');
  if (!password || password.length < 8) throw new Error('Password must be at least 8 characters.');

  const invite = findUnusedInvite(inviteCode);
  if (!invite) throw new Error('Invalid or already-used invite code.');

  if (findUserByEmail(email)) throw new Error('An account with that email already exists.');

  const { salt, hash } = hashPassword(password);
  const user = {
    id: 'u-' + crypto.randomBytes(8).toString('hex'),
    email,
    passHash: hash,
    salt,
    createdAt: new Date().toISOString(),
  };
  const users = loadUsers();
  users.push(user);
  saveUsers(users);
  markInviteUsed(inviteCode, user.id);

  // Give the new user their own music folder immediately.
  fs.mkdirSync(path.join(__dirname, 'music', user.id), { recursive: true });

  return user;
}

function authenticate(email, password) {
  const user = findUserByEmail(email);
  if (!user) return null;
  if (!verifyPassword(password, user.salt, user.passHash)) return null;
  return user;
}

// ─── Express middleware ───────────────────────────────────────────────────────
// Attaches req.user when a valid session exists; requireAuth() 401s otherwise.
function attachUser(req, res, next) {
  let user = req.session && req.session.userId ? findUserById(req.session.userId) : null;
  const saved = unseal(readCookie(req, REMEMBER));
  if (!user && saved && check(saved.user)) {
    user = restoreUser(saved.user);
    if (req.session) req.session.userId = user.id;
  }
  if (user && saved && saved.user.googleId === user.googleId) mergeNewer(user, saved.user);
  if (user && user.googleId) {
    const pass = check(user);
    if (!pass) { forget(res); user = null; if (req.session) delete req.session.userId; }
    else {
      if ((pass.inv || '') !== ((user.pass && user.pass.inv) || '')) { user.pass = pass; savePass(user.id, pass); }
      // renew it when something changed (a new Drive link, say), or once a week so that it never runs out while in use
      if (!saved || fingerprint(saved.user) !== fingerprint(user) || Date.now() - saved.at > 7 * 24 * 60 * 60 * 1000) remember(res, user);
    }
  } else if (!user && saved) forget(res);
  req.user = user || undefined;
  next();
}
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not logged in.' });
  next();
}

module.exports = {
  createInvite, findUnusedInvite,
  createUser, authenticate, findUserById, findUserByEmail,
  findUserByGoogleId, findOrCreateGoogleUser,
  saveDriveRefreshToken, clearDriveRefreshToken, saveDriveFolder,
  attachUser, requireAuth, setGate, check, savePass, saveAi, cleanEmail, serverSecret, remember, forget,
};
