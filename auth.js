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

// ─── Google sign-in ───────────────────────────────────────────────────────────
// Invite-gating is handled entirely by Google itself: the OAuth consent screen
// stays in "Testing" status with an explicit test-user allowlist, so only
// accounts you've added there can even complete sign-in. No invite code needed
// here — if someone reaches the callback with a valid Google profile, Google
// already let them through the gate.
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
  saveUsers(users);
}
// The link stopped working: forget the token (the chosen folder is kept for when they reconnect).
function clearDriveRefreshToken(userId) {
  const users = loadUsers();
  const user = users.find(u => u.id === userId);
  if (!user || !user.drive) return;
  delete user.drive.refreshToken;
  saveUsers(users);
}
function saveDriveFolder(userId, folderId, folderName) {
  const users = loadUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return;
  user.drive = user.drive || {};
  user.drive.folderId = folderId;
  user.drive.folderName = folderName;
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
  if (req.session && req.session.userId) {
    req.user = findUserById(req.session.userId) || null;
  }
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
  attachUser, requireAuth,
};
