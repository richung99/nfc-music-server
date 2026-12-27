require('dotenv').config();

const express = require('express');
const session = require('express-session');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');
const https   = require('https');
const http    = require('http');
const cron    = require('node-cron');

// Auto-build retrochung.html from src/ on every server start
require('./build');

const auth = require('./auth');
const googleAuth = require('./google-auth');

const app       = express();
const HTTP_PORT  = process.env.PORT || 3000;
const HTTPS_PORT = 8443;

// ─── Multi-tenant mode ────────────────────────────────────────────────────────
// Set MULTI_TENANT=1 for the public/invite-only deployment: gates everything
// behind login and scopes each user to their own music/<userId>/ folder.
// Leave unset for the original single-household victus setup — unauthenticated,
// one shared music/ folder, exactly as before.
const MULTI_TENANT = process.env.MULTI_TENANT === '1';

if (!process.env.SESSION_SECRET && MULTI_TENANT) {
  console.error('MULTI_TENANT=1 requires SESSION_SECRET to be set in .env — refusing to start with an insecure default.');
  process.exit(1);
}

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-only-insecure-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1', // set to 1 once served over HTTPS
  },
}));
// Who may come in: the owner, and the guests they invite from the app (see guests.js).
const guests = MULTI_TENANT ? require('./guests')({
  ownerEmail: process.env.CARD_OWNER_EMAIL, secret: auth.serverSecret, cleanEmail: auth.cleanEmail,
  driveForUser: u => googleAuth.driveForUser(u),
}) : null;
if (guests) {
  auth.setGate(guests);
  if (!guests.on) console.warn('CARD_OWNER_EMAIL is not set: anyone Google lets through can sign in.');
}
app.use(auth.attachUser);

// Resolve the music directory for the current request: per-user under
// multi-tenant mode, the single shared folder otherwise.
function musicDirFor(req) {
  if (!MULTI_TENANT) return path.join(__dirname, 'music');
  return path.join(__dirname, 'music', req.user.id);
}

// ─── SSL cert loading ─────────────────────────────────────────────────────────
const TAILSCALE_HOSTNAME = process.env.TAILSCALE_HOSTNAME || '';
let sslOptions = null;

// Try mkcert IP cert first (100.66.156.107.pem / 100.66.156.107-key.pem)
const mkcertCert = path.join(__dirname, '100.66.156.107.pem');
const mkcertKey  = path.join(__dirname, '100.66.156.107-key.pem');
if (fs.existsSync(mkcertCert) && fs.existsSync(mkcertKey)) {
  sslOptions = { cert: fs.readFileSync(mkcertCert), key: fs.readFileSync(mkcertKey) };
  console.log('SSL certs loaded (mkcert IP cert)');
} else if (TAILSCALE_HOSTNAME) {
  // Fall back to Tailscale cert
  const certPath = path.join(__dirname, `${TAILSCALE_HOSTNAME}.crt`);
  const keyPath  = path.join(__dirname, `${TAILSCALE_HOSTNAME}.key`);
  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    sslOptions = { cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) };
    console.log(`SSL certs loaded for ${TAILSCALE_HOSTNAME}`);
  } else {
    console.warn(`SSL cert files not found for ${TAILSCALE_HOSTNAME}`);
  }
}

// Ensure tmp dir exists for uploads
fs.mkdirSync(path.join(__dirname, 'tmp'), { recursive: true });

// ─── Config ───────────────────────────────────────────────────────────────────
// Root folder where your music lives. Each album is a subfolder containing:
//   - album.json   (metadata)
//   - cover.jpg    (album art)
//   - 01.mp3, 02.mp3 ... (audio files, any order matches the JSON tracklist)
const MUSIC_DIR = path.join(__dirname, 'music');
const RADIO_DIR = path.join(__dirname, 'public', 'radio');

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Auth gate (multi-tenant mode only) ───────────────────────────────────────
// Blocks every HTML page except login/signup until there's a session. APIs,
// /audio and /upload check req.user themselves so they can 401 with JSON
// instead of redirecting. Not indexed: see public/robots.txt.
const PUBLIC_PAGES = new Set(['/login.html', '/privacy', '/privacy.html', '/favicon.ico', '/robots.txt']);
const ASSET_EXT = /\.(css|js|png|jpg|jpeg|gif|webp|svg|ico|wav|mp3|glb|bin|woff2?|map)$/i;
app.use((req, res, next) => {
  if (!MULTI_TENANT) return next();
  if (req.path.startsWith('/api/') || req.path.startsWith('/audio/') || req.path.startsWith('/drive-audio/') || req.path.startsWith('/card-audio/') || req.path.startsWith('/upload') || req.path.startsWith('/radio/') || req.path.startsWith('/auth/') || req.path.startsWith('/join/')) return next();
  if (PUBLIC_PAGES.has(req.path)) return next();
  if (req.user) return next();
  if (req.method === 'GET' && !ASSET_EXT.test(req.path)) {
    // e.g. a friend tapping an album card before signing in: come back to it afterwards
    if (req.path.startsWith('/play/')) req.session.returnTo = req.originalUrl;
    return res.redirect('/login.html');
  }
  next();
});

// ─── Auth routes — Sign in with Google ────────────────────────────────────────
// Login, the guest list, and
// Drive authorization all happen in this one redirect round trip.
app.get('/auth/google', (req, res) => {
  if (!MULTI_TENANT) return res.status(404).send('Not available in single-household mode.');
  try {
    // where to land afterwards; only ever a path on this site
    const back = String(req.query.back || '');
    if (/^\/(?![\/\\])/.test(back)) req.session.returnTo = back;
    res.redirect(googleAuth.getAuthUrl(req.user && req.user.email));
  } catch (e) {
    res.status(500).send(`Google sign-in isn't configured: ${e.message}`);
  }
});

app.get('/auth/google/callback', async (req, res) => {
  if (!MULTI_TENANT) return res.status(404).send('Not available in single-household mode.');
  const { code, error } = req.query;
  // cancelled while already signed in: just go back to the library
  if (error && req.user) delete req.session.returnTo;
  if (error) return res.redirect(req.user ? '/?drive=no' : `/login.html?error=${encodeURIComponent(error)}`);
  try {
    const user = await googleAuth.handleCallback(code, req.session.invite);
    delete req.session.invite;
    req.session.userId = user.id;
    auth.remember(res, auth.findUserById(user.id));
    // only ever a path on this site (never //host or a full URL)
    const back = typeof req.session.returnTo === 'string' && /^\/(?!\/)/.test(req.session.returnTo) ? req.session.returnTo : '/';
    delete req.session.returnTo;
    const linked = auth.findUserById(user.id)?.drive?.refreshToken;
    res.redirect(back === '/' && !linked ? '/?drive=no' : back);
  } catch (e) {
    console.error('[auth] Google callback failed:', e.message);
    res.redirect('/login.html?error=' + (e.notInvited ? 'not_invited' : 'failed'));
  }
});

// ─── Guests ───────────────────────────────────────────────────────────────────
const siteUrl = req => (process.env.BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
// GET /join/<token> — an invite link. Opening it uses nothing up (message apps open links to preview them); signing in does.
app.get('/join/:token', (req, res) => {
  if (!guests) return res.status(404).send('Not available in single-household mode.');
  if (req.user) return res.redirect('/');
  const r = guests.readInvite(req.params.token);
  // a taken link still goes through to Google: it may be the same guest on a new phone
  if (r.error) return res.redirect('/login.html?error=' + r.error);
  req.session.invite = r.inv;
  res.redirect('/login.html?invited=1');
});
function ownerOnly(req, res, next) {
  if (!guests || !guests.isOwner(req.user)) return res.status(403).json({ error: 'Only the owner can do this.' });
  next();
}
// GET /api/guests -> { guests: [...] | null when the list can't be read, invite: a fresh link }
app.get('/api/guests', ownerOnly, async (req, res) => {
  res.json({ guests: await guests.list(), invite: `${siteUrl(req)}/join/${guests.makeInvite()}` });
});
app.post('/api/guests/remove', ownerOnly, async (req, res) => {
  try { await guests.remove(String((req.body && req.body.id) || '')); res.json({ guests: await guests.list() }); }
  catch (e) { res.status(502).json({ error: 'Could not save to Google Drive.' }); }
});

app.post('/api/logout', (req, res) => {
  auth.forget(res);
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/me', (req, res) => {
  if (!MULTI_TENANT) return res.json({ multiTenant: false });
  if (!req.user) return res.json({ multiTenant: true, email: null });
  res.json({
    multiTenant: true,
    email: req.user.email,
    name: req.user.name,
    picture: req.user.picture,
    owner: !!guests && guests.isOwner(req.user),
    driveLinked: !!(req.user.drive && req.user.drive.refreshToken),
    driveFolder: req.user.drive ? req.user.drive.folderName || null : null,
  });
});

// ─── Drive library (multi-tenant mode) ────────────────────────────────────────
// Lets a user point RETROCHUNG at a folder in their own Google Drive instead
// of uploading files to this server — so their music never touches our disk
// or storage bill. Needs the drive scope (read the library, add uploaded albums).
app.get('/api/drive/folders', auth.requireAuth, async (req, res) => {
  try {
    const drive = googleAuth.driveForUser(req.user);
    const q = req.query.q ? `name contains '${String(req.query.q).replace(/'/g, "")}' and ` : '';
    const result = await drive.files.list({
      q: `${q}mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      fields: 'files(id, name)',
      pageSize: 25,
    });
    res.json({ folders: result.data.files || [] });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post('/api/drive/link', auth.requireAuth, async (req, res) => {
  const { folderId } = req.body || {};
  if (!folderId) return res.status(400).json({ error: 'folderId required' });
  try {
    const drive = googleAuth.driveForUser(req.user);
    const folder = await drive.files.get({ fileId: folderId, fields: 'id, name' });
    auth.saveDriveFolder(req.user.id, folder.data.id, folder.data.name);
    res.json({ ok: true, folderName: folder.data.name });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/drive/tracks', auth.requireAuth, async (req, res) => {
  const folderId = req.user.drive && req.user.drive.folderId;
  if (!folderId) return res.status(400).json({ error: 'No Drive folder linked yet.' });
  try {
    const drive = googleAuth.driveForUser(req.user);
    const result = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false and (mimeType contains 'audio/' or name contains '.mp3' or name contains '.m4a' or name contains '.flac' or name contains '.wav')`,
      fields: 'files(id, name, mimeType, size)',
      pageSize: 500,
    });
    res.json({ tracks: result.data.files || [] });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Streams one Drive-hosted audio file through to the browser, forwarding
// Range requests so seeking/scrubbing works. The file is only reachable
// through the requesting user's own drive.readonly token, so there's no
// cross-account exposure: Drive itself 403s if they don't own/can't see it.
app.get('/drive-audio/:fileId', auth.requireAuth, async (req, res) => {
  try {
    const drive = googleAuth.driveForUser(req.user);
    const meta = await drive.files.get({ fileId: req.params.fileId, fields: 'size, mimeType, name' });
    const size = parseInt(meta.data.size, 10);
    const range = req.headers.range;

    const reqOptions = { fileId: req.params.fileId, alt: 'media' };
    const axiosConfig = { responseType: 'stream' };
    if (range && size) {
      axiosConfig.headers = { Range: range };
    }

    const driveRes = await drive.files.get(reqOptions, axiosConfig);

    if (range && size) {
      const [, startStr, endStr] = range.match(/bytes=(\d*)-(\d*)/) || [];
      const start = startStr ? parseInt(startStr, 10) : 0;
      const end = endStr ? parseInt(endStr, 10) : size - 1;
      res.status(206);
      res.set({
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': meta.data.mimeType || 'audio/mpeg',
      });
    } else {
      res.set({
        'Accept-Ranges': 'bytes',
        'Content-Length': size,
        'Content-Type': meta.data.mimeType || 'audio/mpeg',
      });
    }
    driveRes.data.pipe(res);
  } catch (e) {
    console.error('[drive-audio] stream failed:', e.message);
    res.status(400).json({ error: e.message });
  }
});

// Serve the frontend (index.html + assets) from /public
// Drive-backed library for signed-in users (see drive-library.js)
const driveLib = MULTI_TENANT ? require('./drive-library')(googleAuth.driveForUser, { isLinkError: googleAuth.isLinkError, onUnlinked: auth.clearDriveRefreshToken }) : null;
if (driveLib) { app.locals.driveLib = driveLib; app.use(driveLib); }

app.get('/privacy', (req, res) => res.sendFile(path.join(__dirname, 'public', 'privacy.html')));
app.use(express.static(path.join(__dirname, 'public')));

// Album uploader utility
const uploader = require('./uploader');
app.use('/upload', MULTI_TENANT ? [auth.requireAuth, uploader] : uploader);

// ─── Helper: load an album's metadata ─────────────────────────────────────────
function loadAlbum(musicDir, albumId) {
  const albumDir = path.join(musicDir, albumId);
  if (!fs.existsSync(albumDir)) return null;

  const metaPath = path.join(albumDir, 'album.json');
  if (!fs.existsSync(metaPath)) return null;

  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    meta.tracks = meta.tracks.map((track, i) => ({
      ...track,
      url: `/audio/${albumId}/${track.file}`,
    }));
    meta.cover = `/audio/${albumId}/cover.jpg`;
    meta.id = albumId;
    return meta;
  } catch(e) {
    console.error('loadAlbum error:', e.message);
    return null;
  }
}

// ─── Routes ───────────────────────────────────────────────────────────────────
// maybeRequireAuth: a real 401/redirect gate in multi-tenant mode, a no-op
// pass-through for the original single-household (victus) deployment.
const maybeRequireAuth = MULTI_TENANT ? auth.requireAuth : (req, res, next) => next();

// GET /api/albums
// Returns a list of all albums in the CURRENT USER's library (single shared
// folder when not in multi-tenant mode).
app.get('/api/albums', maybeRequireAuth, (req, res) => {
  const musicDir = musicDirFor(req);
  if (!fs.existsSync(musicDir)) {
    return res.json([]);
  }

  const albums = fs.readdirSync(musicDir)
    .filter(name => {
      const full = path.join(musicDir, name);
      return fs.statSync(full).isDirectory();
    })
    .map(id => loadAlbum(musicDir, id))
    .filter(Boolean); // drop any folders missing album.json

  res.json(albums);
});

// GET /api/album/:id
// Returns metadata + track list for a single album.
// This is the endpoint your NFC tag URL will trigger.
app.get('/api/album/:id', maybeRequireAuth, (req, res) => {
  const album = loadAlbum(musicDirFor(req), req.params.id);

  if (!album) {
    return res.status(404).json({
      error: `Album "${req.params.id}" not found.`
    });
  }

  res.json(album);
});

// ─── Album cards ──────────────────────────────────────────────────────────────
// An album card holds /play/<album>?from=<owner's Google ID>. If the album is in
// the tapper's own library it plays from there. Otherwise it plays from the
// card owner's library: the server streams it with the OWNER's Drive connection,
// so the tapper is never given any access to the owner's Drive, and the album is
// not added to the tapper's library (it plays only from the card).
// Older cards have no from=; they fall back to CARD_OWNER_EMAIL (the site owner).
// Like the rest of the site, this needs an invited, signed-in account.
function cardOwner(from) {
  if (!MULTI_TENANT || !driveLib) return null;
  const u = from ? auth.findUserByGoogleId(String(from))
    : (process.env.CARD_OWNER_EMAIL ? auth.findUserByEmail(process.env.CARD_OWNER_EMAIL) : null);
  return u && u.googleId && u.drive && u.drive.refreshToken ? u : null;
}
const ownerName = u => (String(u.name || '').trim().split(/\s+/)[0] || String(u.email || '').split('@')[0] || 'A FRIEND');

// GET /api/card/:id[?from=] -> { album, from? }   ("from" is set only when the album comes from someone else)
app.get('/api/card/:id', maybeRequireAuth, async (req, res) => {
  const id = req.params.id;
  try {
    let own = null;
    if (driveLib && req.user && req.user.drive && req.user.drive.refreshToken) own = await driveLib.loadAlbum(req.user, id);
    else own = loadAlbum(musicDirFor(req), id);
    if (own) return res.json({ album: own });
    const owner = cardOwner(req.query.from);
    if (!owner || (req.user && owner.id === req.user.id)) return res.status(404).json({ error: `Album "${id}" not found.` });
    const album = await driveLib.loadAlbum(owner, id);
    if (!album) return res.status(404).json({ error: `Album "${id}" not found.` });
    const base = `/card-audio/${encodeURIComponent(owner.googleId)}/${encodeURIComponent(id)}`;
    res.json({
      album: { ...album, cover: `${base}/cover.jpg`, tracks: album.tracks.map(t => ({ ...t, url: `${base}/${t.file}` })) },
      from: { name: ownerName(owner) },
    });
  } catch (e) {
    console.error('[card]', e.message);
    res.status(502).json({ error: 'Could not load this album.' });
  }
});

// GET /card-audio/:owner/:albumId/:filename — that one album's files from the owner's Drive
app.get('/card-audio/:owner/:albumId/:filename', maybeRequireAuth, async (req, res) => {
  const owner = MULTI_TENANT && driveLib ? auth.findUserByGoogleId(req.params.owner) : null;
  if (!owner || !owner.drive || !owner.drive.refreshToken) return res.status(404).send('File not found');
  // only the music and the cover, nothing else in the album folder
  if (!/^(cover\.jpg|[^/]+\.(mp3|m4a|flac))$/i.test(req.params.filename)) return res.status(404).send('File not found');
  try {
    if (!(await driveLib.streamFile(owner, req.params.albumId, req.params.filename, req, res))) res.status(404).send('File not found');
  } catch (e) {
    console.error('[card-audio]', e.message);
    if (!res.headersSent) res.status(502).send('Google Drive error');
  }
});

// GET /api/card-link/:id — the link to write on a card for one of your own albums
app.get('/api/card-link/:id', maybeRequireAuth, (req, res) => {
  const from = MULTI_TENANT && req.user && req.user.googleId ? `?from=${encodeURIComponent(req.user.googleId)}` : '';
  res.json({ link: `${process.env.BASE_URL || `${req.protocol}://${req.get('host')}`}/play/${encodeURIComponent(req.params.id)}${from}` });
});

// GET /audio/:albumId/:filename
// Streams audio files and images with range request support (needed for
// seeking in the browser audio player). Scoped to the requesting user's own
// folder in multi-tenant mode — a track ID from someone else's library 404s,
// it never falls through to another account's files.
app.get('/audio/:albumId/:filename', maybeRequireAuth, (req, res) => {
  const filePath = path.join(musicDirFor(req), req.params.albumId, req.params.filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send('File not found');
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  // Images — serve normally
  if (!range) {
    res.sendFile(filePath);
    return;
  }

  // Audio — handle range requests so the browser can seek
  const parts = range.replace(/bytes=/, '').split('-');
  const start = parseInt(parts[0], 10);
  const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
  const chunkSize = end - start + 1;

  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.mp3': 'audio/mpeg',
    '.flac': 'audio/flac',
    '.ogg': 'audio/ogg',
    '.opus': 'audio/ogg; codecs=opus',
    '.aac': 'audio/aac',
    '.m4a': 'audio/mp4',
    '.wav': 'audio/wav',
  };
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  res.writeHead(206, {
    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
    'Accept-Ranges': 'bytes',
    'Content-Length': chunkSize,
    'Content-Type': contentType,
  });

  fs.createReadStream(filePath, { start, end }).pipe(res);
});

// ─── Radio files ──────────────────────────────────────────────────────────────
// Serve MP3s from public/radio/ — express.static handles range requests,
// special characters, and spaces in filenames correctly
app.use('/radio', express.static(path.join(__dirname, 'public', 'radio'), {
  setHeaders: (res) => {
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', 'audio/mpeg');
  }
}));

// ─── Library home screen ───────────────────────────────────────────────────────
// The flat retro UI is the default home screen. The previous arcade-style
// library stays available at /classic as a fallback.
app.get('/', (req, res) => {
  res.set('x-rc', '1'); // tells the service worker this page came from us, not from the host's waking-up screen
  res.sendFile(path.join(__dirname, 'public', 'flat.html'));
});
app.get('/classic', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'library.html'));
});

// ─── Gacha slot machine ─────────────────────────────────────────────────────────
app.get('/gacha', maybeRequireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'gacha.html'));
});

// ─── Gacha playlist batch (background-curated, real tracks) ────────────────
// See gacha-engine.js. Per-user in multi-tenant mode: each account gets its
// own batch of 5 curated playlists drawn from ITS OWN uploaded library, with
// its own independent 30-minute cooldown. In single-household mode (no
// MULTI_TENANT) userKey is null and everyone shares the one batch, same as
// before.
const gacha = require('./gacha-engine');
const aiKeys = require('./ai-key');

// Optional AI (playlist names + track tagging) with the user's own key from Gemini, Groq, OpenRouter or Claude. Multi-user
// mode only (single-household mode names playlists with the local Ollama model).
const aiTries = new Map(); // userId -> recent save attempts, to stop key-guessing
app.get('/api/ai-key', maybeRequireAuth, (req, res) => {
  if (!MULTI_TENANT) return res.json({ available: false });
  res.json({ available: true, ...aiKeys.info(req.user.id), providers: Object.keys(aiKeys.PROVIDERS) });
});
app.put('/api/ai-key', maybeRequireAuth, async (req, res) => {
  if (!MULTI_TENANT) return res.status(404).json({ error: 'Not available.' });
  const now = Date.now(), recent = (aiTries.get(req.user.id) || []).filter(t => now - t < 60000);
  if (recent.length >= 5) return res.status(429).json({ error: 'TOO MANY TRIES' });
  aiTries.set(req.user.id, [...recent, now]);
  try {
    await aiKeys.validateAndSave(req.user.id, req.body && req.body.provider, req.body && req.body.key);
    gacha.resetNaming(req.user.id);
    auth.remember(res, auth.findUserById(req.user.id));
    res.json({ available: true, ...aiKeys.info(req.user.id) });
  } catch (e) {
    const msg = { format: 'WRONG KIND OF KEY', rejected: 'KEY REJECTED', credits: 'KEY HAS NO CREDITS', model: 'NO MODEL FOR THIS KEY' }[e.code] || 'COULD NOT CHECK KEY';
    if (e.code !== 'format') console.error(`[ai-key] ${req.body && req.body.provider}: ${e.code || 'error'} ${e.status || ''} ${String(e.message).slice(0, 200)}`);
    res.status(e.code === 'failed' || !e.code ? 502 : 400).json({ error: [e.status ? `${msg} (${e.status})` : msg, e.hint].filter(Boolean).join(' \u00b7 ') });
  }
});
app.delete('/api/ai-key', maybeRequireAuth, (req, res) => {
  if (!MULTI_TENANT) return res.status(404).json({ error: 'Not available.' });
  aiKeys.remove(req.user.id);
  auth.remember(res, auth.findUserById(req.user.id));
  res.json({ available: true, set: false });
});
function userKeyFor(req) { return MULTI_TENANT ? req.user.id : null; }

app.get('/api/gacha/batch', maybeRequireAuth, async (req, res) => {
  try {
    const state = driveLib && req.user.drive?.refreshToken
      ? await gacha.getUserState(req.user.id, () => driveLib.listAlbums(req.user), aiKeys.get(req.user.id))
      : await gacha.getState(userKeyFor(req));
    res.json(state);
  } catch (err) {
    console.error('gacha batch error:', err.message);
    res.status(500).json({ error: 'Failed to load gacha batch' });
  }
});

app.post('/api/gacha/complete', maybeRequireAuth, async (req, res) => {
  const { batchId } = req.body || {};
  if (!batchId) return res.status(400).json({ error: 'batchId is required' });
  try {
    const state = driveLib && req.user.drive?.refreshToken
      ? await gacha.markUserComplete(batchId, req.user.id, () => driveLib.listAlbums(req.user), aiKeys.get(req.user.id))
      : await gacha.markComplete(batchId, userKeyFor(req));
    res.json(state);
  } catch (err) {
    console.error('gacha complete error:', err.message);
    res.status(500).json({ error: 'Failed to register completion' });
  }
});

// ─── Saved playlists (server-side, shared across all devices) ────────────────
// One shared file in single-household mode; one file per user under
// multi-tenant mode so accounts never see each other's saved playlists.
function savedFileFor(req) {
  if (!MULTI_TENANT) return path.join(__dirname, 'saved-playlists.json');
  return path.join(__dirname, 'saved', `${req.user.id}.json`);
}
function loadSaved(req) {
  try { return JSON.parse(fs.readFileSync(savedFileFor(req), 'utf-8')); }
  catch (e) { return []; }
}
function persistSaved(req, list) {
  const file = savedFileFor(req);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list, null, 2));
}

app.get('/api/saved', maybeRequireAuth, (req, res) => {
  res.json(loadSaved(req));
});

app.post('/api/saved', maybeRequireAuth, (req, res) => {
  const playlist = req.body;
  if (!playlist?.id || !playlist?.name) {
    return res.status(400).json({ error: 'playlist must have id and name' });
  }
  const list = loadSaved(req);
  if (list.some(p => p.id === playlist.id)) {
    return res.status(409).json({ error: 'already saved' });
  }
  list.unshift(playlist);
  persistSaved(req, list);
  res.json({ ok: true, count: list.length });
});

app.delete('/api/saved/:id', maybeRequireAuth, (req, res) => {
  const list = loadSaved(req).filter(p => p.id !== req.params.id);
  persistSaved(req, list);
  res.json({ ok: true, count: list.length });
});

// ─── Listening log (year-end wrapped) ─────────────────────────────────────────
// The player reports each listen; see listening.js. Stored per account under
// plays/ and, for accounts with a linked Drive, synced to their own Drive so a
// redeploy can't lose a year of history.
const listening = require('./listening')({
  dir: path.join(__dirname, 'plays'),
  driveForUser: MULTI_TENANT ? googleAuth.driveForUser : null,
});
const playKey = req => (MULTI_TENANT ? req.user.id : 'household');
const playYear = req => {
  const y = parseInt(req.query.year, 10);
  return y >= 2020 && y <= 2100 ? y : new Date().getFullYear();
};
app.post('/api/plays', maybeRequireAuth, (req, res) => {
  const n = listening.record(playKey(req), req.user || null, req.body && req.body.plays);
  res.json({ ok: true, accepted: n });
});
app.get('/api/plays/stats', maybeRequireAuth, async (req, res) => {
  try { res.json(await listening.stats(playKey(req), req.user || null, playYear(req))); }
  catch (err) { console.error('plays stats error:', err.message); res.status(500).json({ error: 'Could not load listening stats' }); }
});
app.get('/api/plays/export', maybeRequireAuth, async (req, res) => {
  try {
    const y = playYear(req);
    res.set({ 'Content-Type': 'application/x-ndjson', 'Content-Disposition': `attachment; filename="retrochung-plays-${y}.jsonl"` });
    res.send(await listening.exportYear(playKey(req), req.user || null, y));
  } catch (err) { console.error('plays export error:', err.message); res.status(500).json({ error: 'Could not export listening log' }); }
});
process.on('SIGTERM', () => { listening.flushAll().finally(() => process.exit(0)); });

// ─── Buddy (per-account animated pixel pet shown on the player) ───────────────
// Same storage pattern as saved playlists: one shared file in single-household
// mode, one file per user under multi-tenant mode. The drawing is validated and
// rebuilt field by field so only plain 16x12 on/off grids can ever be stored.
const BUDDY_W = 16, BUDDY_H = 12, BUDDY_MAX_FRAMES = 4;
function buddyFileFor(req) {
  if (!MULTI_TENANT) return path.join(__dirname, 'buddy.json');
  return path.join(__dirname, 'buddies', `${req.user.id}.json`);
}
function cleanBuddyFrames(frames) {
  if (!Array.isArray(frames) || frames.length < 1 || frames.length > BUDDY_MAX_FRAMES) return null;
  const out = [];
  for (const f of frames) {
    if (!Array.isArray(f) || f.length !== BUDDY_H) return null;
    const rows = [];
    for (const r of f) {
      if (!Array.isArray(r) || r.length !== BUDDY_W) return null;
      rows.push(r.map(v => (v ? 1 : 0)));
    }
    out.push(rows);
  }
  return out;
}
function cleanBuddy(b) {
  if (!b || typeof b !== 'object') return null;
  const play = cleanBuddyFrames(b.play), pause = cleanBuddyFrames(b.pause);
  if (!play || !pause) return null;
  const fps = Math.max(1, Math.min(8, parseInt(b.fps, 10) || 3));
  const name = String(b.name || 'CUSTOM').replace(/[^\w \-]/g, '').slice(0, 20) || 'CUSTOM';
  return { name, fps, play, pause };
}
app.get('/api/buddy', maybeRequireAuth, (req, res) => {
  try {
    const b = cleanBuddy(JSON.parse(fs.readFileSync(buddyFileFor(req), 'utf-8')));
    if (b) return res.json(b);
  } catch (e) { /* none saved yet */ }
  res.json(null); // nothing saved yet — the client falls back to the default buddy (src/buddies.js)
});
app.put('/api/buddy', maybeRequireAuth, (req, res) => {
  const b = cleanBuddy(req.body);
  if (!b) return res.status(400).json({ error: 'invalid buddy' });
  const file = buddyFileFor(req);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(b));
  res.json({ ok: true });
});

// ─── Shared affinity aggregation helper ───────────────────────────────────────
function applyRating(track, mood, mood_rating, setting, setting_rating) {
  const MOODS    = ['sunny','cloudy','rainy','snowy','windy','stormy'];
  const SETTINGS = ['bedroom','cafe','gym','work','drive','travel'];

  if(!track.affinities) track.affinities = { moods: {}, settings: {} };
  if(!track.affinities.moods) track.affinities.moods = {};
  if(!track.affinities.settings) track.affinities.settings = {};
  if(!track.affinities.moodRatings) track.affinities.moodRatings = {};
  if(!track.affinities.settingRatings) track.affinities.settingRatings = {};

  if(mood && MOODS.includes(mood) && mood_rating >= 1 && mood_rating <= 5) {
    const nudge   = (mood_rating - 3) * AFFINITY_NUDGE;
    const current = track.affinities.moods[mood] ?? 0.5;
    const count   = track.affinities.moodRatings[mood] ?? 0;
    track.affinities.moodRatings[mood] = count + 1;
    track.affinities.moods[mood] = Math.max(0, Math.min(1,
      Math.round(((current * count) + (current + nudge)) / (count + 1) * 1000) / 1000
    ));
  }

  if(setting && SETTINGS.includes(setting) && setting_rating >= 1 && setting_rating <= 5) {
    const nudge   = (setting_rating - 3) * AFFINITY_NUDGE;
    const current = track.affinities.settings[setting] ?? 0.5;
    const count   = track.affinities.settingRatings[setting] ?? 0;
    track.affinities.settingRatings[setting] = count + 1;
    track.affinities.settings[setting] = Math.max(0, Math.min(1,
      Math.round(((current * count) + (current + nudge)) / (count + 1) * 1000) / 1000
    ));
  }
}

// ─── POST /api/ratings/flush — batch aggregate pending ratings on new batch ───
// Called by gacha.js when a new batchId is detected.
// Accepts: { ratings: [{ albumId, file, mood, mood_rating, setting, setting_rating }] }
app.post('/api/ratings/flush', maybeRequireAuth, (req, res) => {
  const { ratings } = req.body;
  if(!Array.isArray(ratings) || !ratings.length)
    return res.json({ ok: true, processed: 0 });

  // Group by albumId to minimize file reads/writes
  const byAlbum = {};
  for(const r of ratings){
    if(!r.albumId || !r.file) continue;
    if(!byAlbum[r.albumId]) byAlbum[r.albumId] = [];
    byAlbum[r.albumId].push(r);
  }

  let processed = 0;
  let errors = 0;
  const musicDir = musicDirFor(req);

  for(const [albumId, albumRatings] of Object.entries(byAlbum)){
    const jsonPath = path.join(musicDir, albumId, 'album.json');
    if(!fs.existsSync(jsonPath)){ errors++; continue; }

    let album;
    try { album = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')); }
    catch(e){ errors++; continue; }

    let changed = false;
    for(const r of albumRatings){
      const track = album.tracks.find(t => t.file === r.file);
      if(!track){ errors++; continue; }
      applyRating(track, r.mood, r.mood_rating, r.setting, r.setting_rating);
      processed++;
      changed = true;
    }

    if(changed){
      try { fs.writeFileSync(jsonPath, JSON.stringify(album, null, 2)); }
      catch(e){ errors++; }
    }
  }

  console.log(`[server] Flushed ${processed} ratings (${errors} errors)`);
  res.json({ ok: true, processed, errors });
});

// ─── PATCH /api/track/:albumId/:file — update track affinity from player ratings ─
// Accepts: { mood, mood_rating (1-5), setting, setting_rating (1-5) }
// Ratings translate to affinity nudges: 3=neutral, 1-2=negative, 4-5=positive
const AFFINITY_NUDGE = 0.08; // how much one star away from midpoint shifts affinity
app.patch('/api/track/:albumId/:file', maybeRequireAuth, (req, res) => {
  const { albumId, file } = req.params;
  const albumDir  = path.join(musicDirFor(req), albumId);
  const jsonPath  = path.join(albumDir, 'album.json');

  if(!fs.existsSync(jsonPath))
    return res.status(404).json({ error: `Album "${albumId}" not found` });

  let album;
  try { album = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')); }
  catch(e) { return res.status(500).json({ error: 'Could not read album.json' }); }

  const track = album.tracks.find(t => t.file === file);
  if(!track) return res.status(404).json({ error: `Track "${file}" not found` });

  const { mood, mood_rating, setting, setting_rating } = req.body;

  // Ensure affinities structure exists
  if(!track.affinities) track.affinities = { moods: {}, settings: {} };
  if(!track.affinities.moods) track.affinities.moods = {};
  if(!track.affinities.settings) track.affinities.settings = {};

  applyRating(track, mood, mood_rating, setting, setting_rating);

  try {
    fs.writeFileSync(jsonPath, JSON.stringify(album, null, 2));
    console.log(`[server] Affinity updated: ${albumId}/${file} mood=${mood}:${track.affinities.moods[mood]} setting=${setting}:${track.affinities.settings[setting]}`);
    res.json({ ok: true, affinities: track.affinities });
  } catch(e) {
    res.status(500).json({ error: 'Could not write album.json' });
  }
});


// matches this literal route first. player.js reads the playlist from
// sessionStorage (written by gacha.html's PLAY button) instead of an album API.
app.get('/play/gacha', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'flat-player.html'));
});
// The previous arcade-intro player stays available under /classic.
app.get('/classic/play/gacha', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'retrochung.html'));
});

// NFC tag URL: http://yourserver/play/ALBUM_ID
// Scanning the tag opens the gacha-machine launcher (public/flat-launch.html), the
// same steps as the original arcade: hold to power it on (which also unlocks sound),
// insert the token (token NFC card, two-finger hold on iPhone, click/space on desktop),
// then a capsule rolls down the rail and unlocks the album and the flat player takes
// over on that same page so the music starts by itself.
// The library, mixes and anything else that wants to play straight away
// already link with ?skip=1, so they bypass the machine.
app.get('/play/:id', (req, res) => {
  const direct = req.query.skip !== undefined;
  res.sendFile(path.join(__dirname, 'public', direct ? 'flat-player.html' : 'flat-launch.html'));
});
app.get('/classic/play/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'retrochung.html'));
});

// ─── Discovery system ─────────────────────────────────────────────────────────
// Single shared discoveries.json scanning one global library — not yet
// per-user-safe, so it's switched off entirely under MULTI_TENANT rather than
// risk one account's listening/library data leaking into another's feed.
// Worth rebuilding per-user later; out of scope for the initial multi-tenant pass.
const { fetchDiscoveries }  = require('./fetch-discoveries');
const DISCOVERIES_PATH      = path.join(__dirname, 'discoveries.json');

function getDiscoveryState() {
  if (!fs.existsSync(DISCOVERIES_PATH)) return null;
  try { return JSON.parse(fs.readFileSync(DISCOVERIES_PATH, 'utf-8')); }
  catch(e) { return null; }
}

function saveDiscoveryState(state) {
  fs.writeFileSync(DISCOVERIES_PATH, JSON.stringify(state, null, 2));
}

function notifyUpload(albumId, title, artist) {
  let state = getDiscoveryState() || { discoveries: [], generatedAt: null, uploads: [] };
  if (!state.uploads) state.uploads = [];
  state.uploads.push({ albumId, title, artist, addedAt: new Date().toISOString() });
  if (state.uploads.length > 20) state.uploads = state.uploads.slice(-20);
  saveDiscoveryState(state);
  console.log(`[server] Upload notification added: ${artist} — ${title}`);
}

if (!MULTI_TENANT) {
  (async () => {
    const state = getDiscoveryState();
    if (!state) {
      console.log('[discoveries] No discoveries.json found, running initial fetch...');
      await fetchDiscoveries();
      return;
    }
    const lastRun    = new Date(state.generatedAt).getTime();
    const hoursSince = (Date.now() - lastRun) / (1000 * 60 * 60);
    if (hoursSince >= 12) {
      console.log(`[discoveries] Last run was ${Math.round(hoursSince)}h ago, running catch-up fetch...`);
      await fetchDiscoveries();
    } else {
      console.log(`[discoveries] Last run was ${Math.round(hoursSince)}h ago, next run scheduled.`);
    }
  })();

  cron.schedule('0 9 * * *',  () => fetchDiscoveries(), { timezone: 'America/New_York' });
  cron.schedule('0 21 * * *', () => fetchDiscoveries(), { timezone: 'America/New_York' });
}

// Household mode: one shared feed (discoveries.json), refreshed by the cron jobs above.
// Multi-user mode: one feed per account, seeded from that person's own Drive library and
// refreshed lazily in the same 9AM / 9PM (New York) windows, so nothing runs for idle accounts.
const DISC_DIR = path.join(__dirname, 'discoveries');
const discBusy = new Map(); // userId -> in-flight refresh
function discSlot(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23',
  }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const day = Date.UTC(+p.year, +p.month - 1, +p.day) / 86400000;
  // 9pm -> 9am is one window (the evening drop), 9am -> 9pm the other
  return +p.hour >= 21 ? day * 2 + 1 : +p.hour >= 9 ? day * 2 : day * 2 - 1;
}
const discFile = id => path.join(DISC_DIR, `${String(id).replace(/[^\w-]/g, '_')}.json`);
function discLoad(id) { try { return JSON.parse(fs.readFileSync(discFile(id), 'utf-8')); } catch (e) { return null; } }
function discRefresh(user) {
  if (discBusy.has(user.id)) return discBusy.get(user.id);
  const job = (async () => {
    const prev = discLoad(user.id) || {};
    const state = { ...prev, tryAt: Date.now() };
    try {
      const artists = new Set();
      for (const a of await driveLib.listAlbums(user)) {
        if (a.artist) artists.add(String(a.artist).toLowerCase().trim());
        for (const t of (a.tracks || [])) if (t.artist) artists.add(String(t.artist).toLowerCase().trim());
      }
      if (artists.size) {
        const r = await require('./fetch-discoveries').generate(artists, new Set(prev.seenArtists || []));
        if (r.discoveries.length) {
          state.discoveries = r.discoveries; state.generatedAt = new Date().toISOString(); state.slot = discSlot();
          state.seenArtists = [...r.seen].slice(-require('./fetch-discoveries').HISTORY_SIZE);
        }
      }
    } catch (err) { console.error(`[discoveries] refresh failed for ${user.id}:`, err.message); }
    fs.mkdirSync(DISC_DIR, { recursive: true });
    fs.writeFileSync(discFile(user.id), JSON.stringify(state, null, 2));
  })().finally(() => discBusy.delete(user.id));
  discBusy.set(user.id, job);
  return job;
}

app.get('/api/discoveries', maybeRequireAuth, (req, res) => {
  const empty = { discoveries: [], uploads: [], generatedAt: null };
  if (!require('./fetch-discoveries').enabled()) return res.json({ ...empty, enabled: false });
  if (!MULTI_TENANT) {
    const state = getDiscoveryState();
    return res.json({ enabled: true, discoveries: (state && state.discoveries) || [], uploads: (state && state.uploads) || [], generatedAt: (state && state.generatedAt) || null });
  }
  const u = req.user;
  if (!driveLib || !u.drive || !u.drive.refreshToken) return res.json({ ...empty, enabled: true, needsDrive: true });
  const st = discLoad(u.id);
  let refreshing = discBusy.has(u.id);
  // Stale = nothing yet for the current 9AM/9PM window. Retry a failed attempt at most every 30 minutes.
  if (!refreshing && (!st || st.slot !== discSlot()) && Date.now() - ((st && st.tryAt) || 0) > 30 * 60 * 1000) {
    discRefresh(u); refreshing = true;
  }
  res.json({ enabled: true, discoveries: (st && st.discoveries) || [], uploads: [], generatedAt: (st && st.generatedAt) || null, refreshing });
});

// ─── Debug catch-all ──────────────────────────────────────────────────────────
app.use((req, res, next) => {
  console.log('Unmatched route:', req.method, req.path);
  next();
});

// Deezer preview links are signed and expire, so the player asks for a fresh one when a stored link stops working.
app.get('/api/discoveries/preview', maybeRequireAuth, async (req, res) => {
  const { artist, track } = req.query;
  if (!artist || !track) return res.status(400).json({ error: 'missing artist or track' });
  try {
    const q    = encodeURIComponent(`artist:"${artist}" track:"${track}"`);
    const data = await fetch(`https://api.deezer.com/search?q=${q}&limit=3`).then(r => r.json());
    for (const r of (data.data || [])) {
      if (r.preview?.length > 0) {
        return res.json({ previewUrl: r.preview.replace(/^http:\/\//, 'https://') });
      }
    }
    res.status(404).json({ error: 'no preview found' });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// PWA files
app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

// Always start HTTP (for local access)
http.createServer(app).listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`\n🎵 NFC Music Server`);
  console.log(`   HTTP:  http://localhost:${HTTP_PORT}`);
  console.log(`   Music: ${MUSIC_DIR}`);
});

// Start HTTPS if certs are available — try 443 first, fall back to 8443
if (sslOptions) {
  const tryHTTPS = (port) => {
    const server = https.createServer(sslOptions, app);
    server.on('error', (err) => {
      if (err.code === 'EACCES' && port === 443) {
        console.log('   Port 443 requires admin, trying 8443...');
        tryHTTPS(8443);
      } else {
        console.error('HTTPS error:', err.message);
      }
    });
    server.listen(port, '0.0.0.0', () => {
      const portStr = port === 443 ? '' : `:${port}`;
      console.log(`   HTTPS: https://${TAILSCALE_HOSTNAME}${portStr}`);
      console.log(`\n   NFC tag URL: https://${TAILSCALE_HOSTNAME}${portStr}/play/ALBUM_ID\n`);
    });
  };
  tryHTTPS(443);
} else {
  console.log(`\n   HTTPS not configured. Set TAILSCALE_HOSTNAME and run tailscale cert.`);
  console.log(`   NFC tag URL (HTTP only): http://YOUR_IP:${HTTP_PORT}/play/ALBUM_ID\n`);
}
