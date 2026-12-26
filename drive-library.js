// drive-library.js — serves a signed-in user's library from their Drive folder,
// in the same shape as the local music/ folder: one subfolder per album holding
// album.json, cover.jpg and the tracks. The player screens need no changes.
const express = require('express');

const DEFAULT_FOLDER = 'RETROCHUNG Library';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const CACHE_MS = 5 * 60 * 1000;
const TYPES = { m4a: 'audio/mp4', mp3: 'audio/mpeg', flac: 'audio/flac', jpg: 'image/jpeg' };

// isLinkError(e): the account's Drive connection itself is no good; onUnlinked(userId): forget it.
module.exports = function driveLibrary(driveForUser, { isLinkError = () => false, onUnlinked = () => {} } = {}) {
  const router = express.Router();
  const cache = new Map(); // userId -> { at, promise }

  const metas = new Map(); // album.json file id -> { mod, promise }: read once, and again only when the file has changed

  // Runs fn over the list, at most n at a time
  async function pool(list, n, fn) {
    const out = new Array(list.length);
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } }));
    return out;
  }

  const quote = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  async function listAll(drive, q) {
    const files = [];
    let pageToken;
    do {
      const { data } = await drive.files.list({
        q, pageToken, pageSize: 1000, fields: 'nextPageToken, files(id, name, mimeType, parents, modifiedTime)',
      });
      files.push(...(data.files || []));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return files;
  }

  async function buildIndex(user) {
    const drive = driveForUser(user);
    let rootId = user.drive.folderId;
    if (!rootId) {
      // Prefer the user's own folder; otherwise use one that was shared with them.
      const named = `name = '${quote(DEFAULT_FOLDER)}' and mimeType = '${FOLDER_TYPE}' and trashed = false`;
      let [root] = await listAll(drive, `${named} and 'me' in owners`);
      if (!root) [root] = await listAll(drive, `${named} and sharedWithMe = true`);
      if (!root) return new Map();
      rootId = root.id;
    }
    const folders = await listAll(drive,
      `'${quote(rootId)}' in parents and mimeType = '${FOLDER_TYPE}' and trashed = false`);
    const albums = new Map();
    // Query the files of 25 albums at a time to keep the request count low.
    const groups = [];
    for (let i = 0; i < folders.length; i += 25) groups.push(folders.slice(i, i + 25));
    const found = await Promise.all(groups.map(g => listAll(drive, `(${g.map(f => `'${f.id}' in parents`).join(' or ')}) and trashed = false`)));
    groups.forEach((group, i) => group.forEach(folder => {
      const inside = found[i].filter(f => f.parents.includes(folder.id)), json = inside.find(f => f.name === 'album.json');
      if (json) albums.set(folder.name, { files: new Map(inside.map(f => [f.name, f.id])), mod: json.modifiedTime });
    }));
    return albums;
  }

  function indexFor(user) {
    const hit = cache.get(user.id);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
    const promise = buildIndex(user);
    cache.set(user.id, { at: Date.now(), promise });
    promise.catch(() => cache.delete(user.id));
    return promise;
  }

  // The library, Spin and discover all ask for every album at the same moment; they share one read of each.
  function metaOf(user, entry) {
    const id = entry.files.get('album.json'), hit = metas.get(id);
    if (hit && hit.mod === entry.mod) return hit.promise;
    const read = () => driveForUser(user).files.get({ fileId: id, alt: 'media' }, { responseType: 'text' });
    const busy = e => [403, 429, 500, 503].includes(Number(e.code || e.response?.status)) && !isLinkError(e);
    const promise = read()
      .catch(e => { if (!busy(e)) throw e; return new Promise(r => setTimeout(r, 800)).then(read); }) // Drive asked us to slow down: once more
      .then(({ data }) => (typeof data === 'string' ? JSON.parse(data.replace(/^\uFEFF/, '')) : data));
    metas.set(id, { mod: entry.mod, promise });
    promise.catch(() => { if (metas.get(id)?.promise === promise) metas.delete(id); });
    return promise;
  }

  async function loadAlbum(user, id) {
    const entry = (await indexFor(user)).get(id);
    if (!entry) return null;
    const meta = await metaOf(user, entry);
    const base = `/audio/${encodeURIComponent(id)}`;
    return {
      ...meta,
      id,
      cover: `${base}/cover.jpg`,
      tracks: meta.tracks.map(t => ({ ...t, url: `${base}/${t.file}` })),
    };
  }

  // Only signed-in users with Drive access are handled here; everyone else
  // falls through to the local-folder routes.
  router.use((req, res, next) => (req.user?.drive?.refreshToken ? next() : next('router')));

  const wrap = fn => (req, res, next) => fn(req, res, next).catch(e => {
    if (isLinkError(e) && !res.headersSent) {
      // Not a fault to report: the account just isn't connected any more. The pages ask to reconnect.
      console.warn('[drive] link no longer works for', req.user.id);
      onUnlinked(req.user.id);
      cache.delete(req.user.id);
      return req.path === '/api/albums' ? res.json([]) : res.status(403).json({ error: 'needs_drive' });
    }
    console.error('[drive]', e.message);
    if (!res.headersSent) res.status(502).json({ error: `Google Drive: ${e.message}` });
  });

  async function listAlbums(user) {
    const ids = [...(await indexFor(user)).keys()];
    const albums = await pool(ids, 24, id => loadAlbum(user, id));
    return albums.filter(Boolean);
  }
  router.listAlbums = listAlbums;
  router.invalidate = userId => cache.delete(userId); // called after an upload so the new album shows up

  router.get('/api/albums', wrap(async (req, res) => {
    res.json(await listAlbums(req.user));
  }));

  router.get('/api/album/:id', wrap(async (req, res) => {
    const album = await loadAlbum(req.user, req.params.id);
    if (!album) return res.status(404).json({ error: `Album "${req.params.id}" not found.` });
    res.json(album);
  }));

  // Streams one file of one album from `user`'s Drive (Range-aware, for seeking). Returns false when that
  // album or file isn't in their library. Also used for album cards, where `user` is the card's owner.
  async function streamFile(user, albumId, filename, req, res) {
    const entry = (await indexFor(user)).get(albumId);
    const fileId = entry?.files.get(filename);
    if (!fileId) return false;
    const range = req.headers.range;
    const upstream = await driveForUser(user).files.get(
      { fileId, alt: 'media' },
      { responseType: 'stream', headers: range ? { Range: range } : {} });
    const header = name => upstream.headers.get?.(name) ?? upstream.headers[name];
    res.status(upstream.status);
    res.set('Accept-Ranges', 'bytes');
    res.set('Content-Type', TYPES[filename.split('.').pop().toLowerCase()] || 'application/octet-stream');
    for (const name of ['content-length', 'content-range']) {
      if (header(name)) res.set(name, header(name));
    }
    upstream.data.on('error', () => res.destroy());
    res.on('close', () => upstream.data.destroy());
    upstream.data.pipe(res);
    return true;
  }
  router.loadAlbum = loadAlbum;
  router.streamFile = streamFile;

  router.get('/audio/:albumId/:filename', wrap(async (req, res) => {
    if (!(await streamFile(req.user, req.params.albumId, req.params.filename, req, res))) res.status(404).send('File not found');
  }));

  return router;
};
