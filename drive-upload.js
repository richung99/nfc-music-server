// drive-upload.js — writes a finished album folder into a user's Drive library.
// Layout matches what drive-library.js reads: <library root>/<albumId>/{album.json, cover.jpg, 01.mp3, ...}
const fs = require('fs');
const path = require('path');

const DEFAULT_FOLDER = 'RETROCHUNG Library';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac', wav: 'audio/wav', jpg: 'image/jpeg', json: 'application/json' };
const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

// Google answers 403 "insufficient authentication scopes" when the stored token
// only has the old read-only permission.
function isScopeError(e) {
  const status = e && (e.code || (e.response && e.response.status));
  return Number(status) === 403 && /scope|insufficient/i.test(String((e && e.message) || ''));
}

async function findOne(drive, query) {
  const { data } = await drive.files.list({ q: query, pageSize: 1, fields: 'files(id, name)' });
  return (data.files || [])[0] || null;
}

// The library root: the linked folder, else the user's "RETROCHUNG Library" folder
// (created if it doesn't exist yet, and then linked so the library finds it).
async function libraryRoot(drive, user, saveFolder) {
  if (user.drive && user.drive.folderId) return user.drive.folderId;
  const named = `name = '${q(DEFAULT_FOLDER)}' and mimeType = '${FOLDER_TYPE}' and trashed = false`;
  const found = await findOne(drive, `${named} and 'me' in owners`) || await findOne(drive, `${named} and sharedWithMe = true`);
  if (found) return found.id;
  const { data } = await drive.files.create({ requestBody: { name: DEFAULT_FOLDER, mimeType: FOLDER_TYPE }, fields: 'id, name' });
  if (saveFolder) saveFolder(user.id, data.id, data.name);
  return data.id;
}

async function albumExists(drive, rootId, albumId) {
  return !!(await findOne(drive, `'${q(rootId)}' in parents and name = '${q(albumId)}' and mimeType = '${FOLDER_TYPE}' and trashed = false`));
}

// Uploads every file in stageDir into a new <albumId> folder under rootId.
// album.json goes last, so a half-finished upload is never listed as an album.
async function uploadAlbum(drive, rootId, albumId, stageDir) {
  const { data: folder } = await drive.files.create({
    requestBody: { name: albumId, mimeType: FOLDER_TYPE, parents: [rootId] }, fields: 'id',
  });
  const names = fs.readdirSync(stageDir).sort((a, b) => (a === 'album.json') - (b === 'album.json') || a.localeCompare(b));
  try {
    for (const name of names) {
      await drive.files.create({
        requestBody: { name, parents: [folder.id] },
        media: { mimeType: MIME[name.split('.').pop().toLowerCase()] || 'application/octet-stream', body: fs.createReadStream(path.join(stageDir, name)) },
        fields: 'id',
      });
    }
  } catch (e) {
    try { await drive.files.delete({ fileId: folder.id }); } catch (_) {}
    throw e;
  }
  return folder.id;
}

module.exports = { libraryRoot, albumExists, uploadAlbum, isScopeError };
