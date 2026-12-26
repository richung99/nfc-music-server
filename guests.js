// guests.js — who may use this server, managed from inside the app.
//
// The site owner (CARD_OWNER_EMAIL) always gets in. Everyone else needs an invite
// link: the owner makes one on the guests screen and sends it; the first Google
// account that signs in through it becomes a guest, and the owner can remove them.
//
// The host wipes local files whenever it restarts, so nothing here relies on them:
//   - an invite link is signed, so it can be checked without having been stored
//   - a guest's own browser keeps their pass (inside the sealed cookie, see auth.js)
//   - the list itself is "RETROCHUNG Data/guests.json" in the OWNER's Drive, read
//     the first time the owner turns up after a restart
// Until that read has happened a pass is taken at its word; afterwards the list
// decides, and a guest who joined in the meantime is added to it.
const crypto = require('crypto');
const { Readable } = require('stream');

const DATA_FOLDER = 'RETROCHUNG Data', FILE = 'guests.json', FOLDER_TYPE = 'application/vnd.google-apps.folder';
const INVITE_DAYS = 7, RETRY_MS = 30 * 1000;

module.exports = function guests({ ownerEmail, secret, driveForUser, cleanEmail }) {
  const owner = cleanEmail(ownerEmail || '');
  const key = crypto.createHash('sha256').update('rc-invite:' + secret).digest();
  // used: invite id -> the Google id that took it, kept after a removal so the same link can't let anyone back in
  const L = { loaded: false, loading: null, failed: 0, guests: [], used: {}, ids: null };
  let ownerUser = null, saving = Promise.resolve();

  const isOwner = u => !!(owner && u && u.googleId && cleanEmail(u.email) === owner);

  // ── invite links ──
  const sign = b => crypto.createHmac('sha256', key).update(b).digest().subarray(0, 12);
  function makeInvite() {
    const b = Buffer.alloc(12);
    b.writeUInt32BE(Math.floor(Date.now() / 1000) + INVITE_DAYS * 86400);
    crypto.randomBytes(8).copy(b, 4);
    return Buffer.concat([b, sign(b)]).toString('base64url');
  }
  // -> { inv } | { error: 'invite_bad' | 'invite_old' | 'invite_used' }
  function readInvite(token) {
    const t = Buffer.from(String(token || ''), 'base64url');
    if (t.length !== 24 || !crypto.timingSafeEqual(t.subarray(12), sign(t.subarray(0, 12)))) return { error: 'invite_bad' };
    if (t.readUInt32BE(0) * 1000 < Date.now()) return { error: 'invite_old' };
    const inv = t.subarray(4, 12).toString('base64url');
    return { inv, taken: L.loaded && !!L.used[inv] };
  }

  // ── the list, in the owner's Drive ──
  async function locate(drive) {
    if (L.ids) return L.ids;
    const one = async q => (await drive.files.list({ q: `${q} and trashed = false`, pageSize: 1, fields: 'files(id)' })).data.files[0];
    let folder = await one(`name = '${DATA_FOLDER}' and mimeType = '${FOLDER_TYPE}' and 'me' in owners`);
    if (!folder) folder = (await drive.files.create({ requestBody: { name: DATA_FOLDER, mimeType: FOLDER_TYPE }, fields: 'id' })).data;
    const file = await one(`'${folder.id}' in parents and name = '${FILE}'`);
    return (L.ids = { folderId: folder.id, fileId: file ? file.id : null });
  }
  function load() {
    if (L.loaded || !ownerUser) return Promise.resolve();
    if (L.loading) return L.loading;
    if (Date.now() - L.failed < RETRY_MS) return Promise.resolve();
    L.loading = (async () => {
      const drive = driveForUser(ownerUser), { fileId } = await locate(drive);
      let d = {};
      if (fileId) { const r = await drive.files.get({ fileId, alt: 'media' }); d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data; }
      L.guests = Array.isArray(d.guests) ? d.guests.filter(g => g && g.googleId) : [];
      L.used = d.used && typeof d.used === 'object' ? d.used : {};
      L.loaded = true;
    })().catch(e => { L.failed = Date.now(); L.ids = null; console.error('[guests] could not read the list:', e.message); }).finally(() => { L.loading = null; });
    return L.loading;
  }
  // Never called before the list has been read, so a freshly restarted server can't overwrite it with an empty one.
  function save() {
    saving = saving.catch(() => {}).then(async () => {
      const drive = driveForUser(ownerUser), ids = await locate(drive);
      const media = { mimeType: 'application/json', body: Readable.from([JSON.stringify({ guests: L.guests, used: L.used }, null, 1)]) };
      if (ids.fileId) await drive.files.update({ fileId: ids.fileId, media });
      else ids.fileId = (await drive.files.create({ requestBody: { name: FILE, parents: [ids.folderId] }, media, fields: 'id' })).data.id;
    });
    saving.catch(e => { L.ids = null; console.error('[guests] could not save the list:', e.message); });
    return saving;
  }

  // ── the gate ── called for every signed-in request. pass: { inv } from the guest's own record
  // -> null when turned away, otherwise the pass they should carry from now on
  function check(user) {
    if (!owner) return user.pass || {};            // no owner set: whoever Google lets through
    if (isOwner(user)) {
      if (user.drive && user.drive.refreshToken) { ownerUser = user; if (!L.loaded) load(); }
      return {};
    }
    const inv = user.pass && user.pass.inv;
    if (!L.loaded) return inv ? user.pass : null;
    const g = L.guests.find(x => x.googleId === user.googleId);
    if (g) return { inv: g.inv };
    if (!inv || L.used[inv]) return null;          // never invited, removed, or someone else's link
    L.guests.push({ googleId: user.googleId, email: user.email, name: user.name || '', inv, joined: new Date().toISOString() });
    L.used[inv] = user.googleId;
    save().catch(() => {});
    return user.pass;
  }

  async function list() {
    await load();
    return L.loaded ? L.guests.map(g => ({ id: g.googleId, name: g.name, email: g.email, joined: g.joined })) : null;
  }
  async function remove(id) {
    await load();
    if (!L.loaded) throw new Error('list not loaded');
    const at = L.guests.findIndex(g => g.googleId === id);
    if (at < 0) return;
    const [gone] = L.guests.splice(at, 1);
    try { await save(); } catch (e) { L.guests.splice(at, 0, gone); throw e; }
  }

  return { on: !!owner, isOwner, makeInvite, readInvite, check, list, remove };
};
