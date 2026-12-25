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

  const quote = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  async function listAll(drive, q) {
    const files = [];
    let pageToken;
    do {
      const { data } = await drive.files.list({
        q, pageToken, pageSize: 1000, fields: 'nextPageToken, files(id, name, mimeType, parents)',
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
    for (let i = 0; i < folders.length; i += 25) {
      const group = folders.slice(i, i + 25);
      const parents = group.map(f => `'${f.id}' in parents`).join(' or ');
      const files = await listAll(drive, `(${parents}) and trashed = false`);
      for (const folder of group) {
        const byName = new Map(files.filter(f => f.parents.includes(folder.id)).map(f => [f.name, f.id]));
        if (byName.has('album.json')) albums.set(folder.name, { files: byName, meta: null });
      }
    }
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

  async function loadAlbum(user, id) {
    const entry = (await indexFor(user)).get(id);
    if (!entry) return null;
    if (!entry.meta) {
      const { data } = await driveForUser(user).files.get(
        { fileId: entry.files.get('album.json'), alt: 'media' }, { responseType: 'text' });
      entry.meta = typeof data === 'string' ? JSON.parse(data.replace(/^﻿/, '')) : data;
    }
    const base = `/audio/${encodeURIComponent(id)}`;
    return {
      ...entry.meta,
      id,
      cover: `${base}/cover.jpg`,
      tracks: entry.meta.tracks.map(t => ({ ...t, url: `${base}/${t.file}` })),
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
    const albums = [];
    for (let i = 0; i < ids.length; i += 8) {
      albums.push(...await Promise.all(ids.slice(i, i + 8).map(id => loadAlbum(user, id))));
    }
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
