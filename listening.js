// listening.js — year-round listening log for the end-of-year "wrapped".
//
// The player reports each track it plays (start time, how long it was actually
// listened to, what it was). Events are stored per account as JSON Lines, one
// file per calendar year, and upserted by event id so the player can report the
// same listen again as it grows (and retry safely).
//
// Durability: the host's disk can be wiped on every deploy, so for accounts with
// a linked Drive the log is also synced to "RETROCHUNG Data/plays-YYYY.jsonl" in
// that user's own Drive. A book is hydrated from Drive (merged, never overwritten)
// before it is ever uploaded, so a freshly wiped server can't clobber the real log.
//
// A "play" is decided at read time, not write time, so the rule can change later
// without losing data: listened >= min(30s, half the track).
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const DATA_FOLDER = 'RETROCHUNG Data';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const SYNC_DELAY_MS = 2 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const PLAY_SECONDS = 30;
// Things done in the app that aren't listens. Same log, same upsert-by-id, so they sync to Drive too.
const ACTS = ['spin', 'spin-save', 'mix-play', 'discovery-open', 'discovery-preview', 'card-write'];

const str = (v, n) => String(v == null ? '' : v).slice(0, n);
const keyOf = s => String(s).replace(/[^\w-]/g, '_').slice(0, 80) || 'household';

// Local calendar parts of an event, using the listener's own UTC offset.
function localParts(e) {
  const d = new Date(e.t - (e.tz || 0) * 60000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), day: d.getUTCDate(), h: d.getUTCHours(), wd: d.getUTCDay() };
}
function dayKey(e) {
  const p = localParts(e);
  return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}
const isPlay = e => e.sec >= Math.min(PLAY_SECONDS, e.dur > 0 ? e.dur / 2 : PLAY_SECONDS);

// Validate and normalise one reported listen. Returns null if it isn't usable.
function clean(e) {
  if (!e || typeof e !== 'object') return null;
  const id = str(e.id, 64);
  if (!/^[\w-]{8,64}$/.test(id)) return null;
  const t = Math.round(Number(e.t));
  if (!(t > 1.5e12) || t > Date.now() + 86400000) return null;
  if (e.act !== undefined) {
    if (!ACTS.includes(e.act)) return null;
    return { v: 2, id, t, tz: Math.max(-900, Math.min(900, parseInt(e.tz, 10) || 0)), act: e.act, ref: str(e.ref, 200) || undefined, sess: str(e.sess, 40) || undefined };
  }
  const dur = Math.max(0, Math.min(36000, Number(e.dur) || 0));
  let sec = Math.max(0, Math.min(6 * 3600, Number(e.sec) || 0));
  if (dur > 0) sec = Math.min(sec, dur + 2);
  if (sec < 1) return null;
  const tz = Math.max(-900, Math.min(900, parseInt(e.tz, 10) || 0));
  const out = {
    id, t, tz, sec: Math.round(sec * 10) / 10, dur: Math.round(dur * 10) / 10,
    albumId: str(e.albumId, 200), album: str(e.album, 200),
    artist: str(e.artist, 200), track: str(e.track, 200), file: str(e.file, 200),
  };
  // Context captured with each listen. All optional; unknown values are dropped rather than rejected.
  const num = (v, max, dp = 1) => { v = Number(v); return Number.isFinite(v) && v >= 0 ? Math.round(Math.min(v, max) * 10 ** dp) / 10 ** dp : undefined; };
  const pick = (v, list) => (list.includes(v) ? v : undefined);
  const extra = {
    v: 2, sess: str(e.sess, 40) || undefined,
    n: num(e.n, 9999, 0), of: num(e.of, 9999, 0),
    how: pick(e.how, ['launch', 'auto', 'next', 'prev', 'pick', 'loop']),
    end: pick(e.end, ['ended', 'skipped']), skipAt: num(e.skipAt, 36000),
    seeks: num(e.seeks, 9999, 0), pauses: num(e.pauses, 9999, 0), pauseSec: num(e.pauseSec, 86400),
    restarts: num(e.restarts, 9999, 0), bg: num(e.bg, 36000),
    shuf: pick(+e.shuf, [0, 1]), loop: pick(+e.loop, [0, 1, 2]), vol: num(e.vol, 100),
    dev: pick(e.dev, ['ios', 'android', 'desktop']), pwa: pick(+e.pwa, [0, 1]), off: pick(+e.off, [0, 1]),
    launch: pick(e.launch, ['nfc', 'web']), who: str(e.who, 20) || undefined,
    genre: str(e.genre, 200) || undefined, year: str(e.year, 10) || undefined,
    mood: str(e.mood, 20) || undefined, setting: str(e.setting, 20) || undefined,
  };
  for (const k of Object.keys(extra)) if (extra[k] !== undefined) out[k] = extra[k];
  if (e.src === 'spin' || e.src === 'card') out.src = e.src;
  if (e.from) out.from = str(e.from, 30);
  if (!out.track && !out.file) return null;
  return out;
}

function fold(map, e) {
  const old = map.get(e.id);
  if (!old) { map.set(e.id, e); return true; }
  if (e.act) return false; // an action is recorded once; a retry is a no-op
  // A listen only ever grows; a report that just adds the ending (same seconds) still counts.
  if (e.sec <= old.sec && !(e.end && !old.end)) return false;
  map.set(e.id, { ...old, ...e, sec: Math.max(old.sec, e.sec) });
  return true;
}

module.exports = function listening({ dir, driveForUser }) {
  const books = new Map(); // "<key>:<year>" -> book

  function bookFor(key, year, user) {
    const id = `${key}:${year}`;
    let b = books.get(id);
    if (!b) {
      b = {
        key, year, events: new Map(), file: path.join(dir, key, `${year}.jsonl`),
        hydrated: !driveForUser, hydrating: null, version: 0, synced: 0, timer: null, user, drive: null,
      };
      try {
        for (const line of fs.readFileSync(b.file, 'utf-8').split('\n')) {
          if (!line.trim()) continue;
          try { const e = clean(JSON.parse(line)); if (e) fold(b.events, e); } catch (_) {}
        }
      } catch (_) { /* nothing recorded yet */ }
      books.set(id, b);
    }
    if (user) b.user = user; // keep the freshest token for background syncs
    return b;
  }

  const hasDrive = b => !!(driveForUser && b.user && b.user.drive && b.user.drive.refreshToken);
  const fileName = b => `plays-${b.year}.jsonl`;
  const quote = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  function appendLocal(b, list) {
    fs.mkdirSync(path.dirname(b.file), { recursive: true });
    fs.appendFileSync(b.file, list.map(e => JSON.stringify(e)).join('\n') + '\n');
  }
  function rewriteLocal(b) {
    fs.mkdirSync(path.dirname(b.file), { recursive: true });
    const tmp = b.file + '.tmp';
    fs.writeFileSync(tmp, serialize(b));
    fs.renameSync(tmp, b.file);
  }
  const serialize = b => [...b.events.values()].sort((x, y) => x.t - y.t).map(e => JSON.stringify(e)).join('\n') + '\n';

  // ── Drive ──
  async function locate(b) {
    if (b.drive) return b.drive;
    const drive = driveForUser(b.user);
    let { data } = await drive.files.list({
      q: `name = '${quote(DATA_FOLDER)}' and mimeType = '${FOLDER_TYPE}' and trashed = false and 'me' in owners`,
      pageSize: 1, fields: 'files(id)',
    });
    let folderId = data.files && data.files[0] && data.files[0].id;
    if (!folderId) {
      ({ data } = await drive.files.create({ requestBody: { name: DATA_FOLDER, mimeType: FOLDER_TYPE }, fields: 'id' }));
      folderId = data.id;
    }
    ({ data } = await drive.files.list({
      q: `name = '${quote(fileName(b))}' and '${folderId}' in parents and trashed = false`,
      pageSize: 1, fields: 'files(id)',
    }));
    b.drive = { client: drive, folderId, fileId: (data.files && data.files[0] && data.files[0].id) || null };
    return b.drive;
  }

  // Merge whatever Drive has into the local book. Required before any upload.
  function hydrate(b) {
    if (b.hydrated) return Promise.resolve(true);
    if (!hasDrive(b)) return Promise.resolve(false);
    if (b.hydrating) return b.hydrating;
    b.hydrating = (async () => {
      try {
        const d = await locate(b);
        let changed = false;
        if (d.fileId) {
          const { data } = await d.client.files.get({ fileId: d.fileId, alt: 'media' }, { responseType: 'text' });
          for (const line of String(data || '').split('\n')) {
            if (!line.trim()) continue;
            try { const e = clean(JSON.parse(line)); if (e && fold(b.events, e)) changed = true; } catch (_) {}
          }
        }
        if (changed) rewriteLocal(b);
        b.hydrated = true;
        return true;
      } catch (err) {
        b.drive = null;
        console.error(`listening: Drive restore failed for ${b.key} ${b.year}:`, err.message);
        return false;
      } finally { b.hydrating = null; }
    })();
    return b.hydrating;
  }

  async function flush(b) {
    clearTimeout(b.timer); b.timer = null;
    if (!hasDrive(b) || b.synced === b.version) return;
    if (!(await hydrate(b))) { schedule(b, RETRY_MS); return; }
    const v = b.version;
    try {
      const d = await locate(b);
      const media = { mimeType: 'application/x-ndjson', body: Readable.from([serialize(b)]) };
      if (d.fileId) await d.client.files.update({ fileId: d.fileId, media });
      else {
        const { data } = await d.client.files.create({
          requestBody: { name: fileName(b), parents: [d.folderId] }, media, fields: 'id',
        });
        d.fileId = data.id;
      }
      b.synced = v;
      if (b.version !== v) schedule(b, SYNC_DELAY_MS);
    } catch (err) {
      b.drive = null;
      console.error(`listening: Drive sync failed for ${b.key} ${b.year}:`, err.message);
      schedule(b, RETRY_MS);
    }
  }
  function schedule(b, ms) {
    if (b.timer || !hasDrive(b)) return;
    b.timer = setTimeout(() => flush(b), ms);
    if (b.timer.unref) b.timer.unref();
  }

  // Best effort on shutdown (deploys send SIGTERM): push anything not yet in Drive.
  async function flushAll(timeoutMs = 8000) {
    const jobs = [...books.values()].filter(b => b.synced !== b.version).map(flush);
    await Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, timeoutMs))]);
  }

  // ── public API ──
  // key: stable account key ("household" when there are no accounts).
  function record(key, user, reported) {
    const touched = new Set();
    let accepted = 0;
    for (const raw of Array.isArray(reported) ? reported.slice(0, 50) : []) {
      const e = clean(raw);
      if (!e) continue;
      const b = bookFor(key, localParts(e).y, user);
      if (fold(b.events, e)) { appendLocal(b, [e]); b.version++; touched.add(b); }
      accepted++;
    }
    for (const b of touched) { hydrate(b).then(() => schedule(b, SYNC_DELAY_MS)); }
    return accepted;
  }

  async function load(key, user, year) {
    const b = bookFor(key, year, user);
    const restored = await hydrate(b);
    return { book: b, complete: restored || b.hydrated || !hasDrive(b) };
  }

  async function exportYear(key, user, year) {
    const { book } = await load(key, user, year);
    return serialize(book);
  }

  async function stats(key, user, year) {
    const { book, complete } = await load(key, user, year);
    const events = [...book.events.values()].sort((a, b) => a.t - b.t);
    const all = events.filter(e => !e.act);
    const acts = events.filter(e => e.act);
    const plays = all.filter(isPlay);

    const tally = (list, keyFn, labelFn) => {
      const m = new Map();
      for (const e of list) {
        const k = keyFn(e); if (!k) continue;
        const r = m.get(k) || { ...labelFn(e), plays: 0, minutes: 0 };
        if (isPlay(e)) r.plays++;
        r.minutes += e.sec / 60;
        m.set(k, r);
      }
      return [...m.values()].map(r => ({ ...r, minutes: Math.round(r.minutes * 10) / 10 }))
        .sort((a, b) => b.plays - a.plays || b.minutes - a.minutes);
    };
    const artistKey = e => String(e.artist || '').trim().toLowerCase();

    const byMonth = Array.from({ length: 12 }, () => ({ plays: 0, minutes: 0 }));
    const byHour = Array(24).fill(0), byWeekday = Array(7).fill(0);
    const days = new Map();
    for (const e of all) {
      const p = localParts(e), d = days.get(dayKey(e)) || { plays: 0, minutes: 0 };
      d.minutes += e.sec / 60; byMonth[p.m].minutes += e.sec / 60;
      if (isPlay(e)) { d.plays++; byMonth[p.m].plays++; byHour[p.h]++; byWeekday[p.wd]++; }
      days.set(dayKey(e), d);
    }
    byMonth.forEach(m => { m.minutes = Math.round(m.minutes * 10) / 10; });

    const dayList = [...days.keys()].sort();
    let longest = 0, run = 0, prev = null;
    for (const k of dayList) {
      const t = Date.parse(k + 'T00:00:00Z');
      run = prev !== null && t - prev === 86400000 ? run + 1 : 1;
      longest = Math.max(longest, run); prev = t;
    }
    let topDay = null;
    for (const [date, d] of days) if (!topDay || d.minutes > topDay.minutes) topDay = { date, plays: d.plays, minutes: Math.round(d.minutes * 10) / 10 };

    const first = plays[0] || null;
    const trackRows = tally(all, e => `${e.albumId}/${e.file || e.track}`, e => ({ track: e.track, artist: e.artist, album: e.album, albumId: e.albumId }));
    const albumRows = tally(all, e => e.albumId || e.album, e => ({ albumId: e.albumId, album: e.album, artist: e.artist }));
    const artistRows = tally(all, artistKey, e => ({ artist: e.artist }));

    // Skips, completion, sessions and context breakdowns.
    const skipped = all.filter(e => e.end === 'skipped');
    const known = all.filter(e => e.end);                       // listens whose ending was recorded
    const withDur = all.filter(e => e.dur > 0);
    const count = (list, f) => { const m = {}; for (const e of list) { const k = f(e); if (k != null && k !== '') m[k] = (m[k] || 0) + 1; } return m; };
    const sessions = new Map();
    for (const e of all) {
      const k = e.sess || `legacy-${dayKey(e)}`;
      const x = sessions.get(k) || { start: e.t, end: e.t, plays: 0, minutes: 0 };
      x.start = Math.min(x.start, e.t); x.end = Math.max(x.end, e.t + e.sec * 1000);
      x.minutes += e.sec / 60; if (isPlay(e)) x.plays++;
      sessions.set(k, x);
    }
    const sess = [...sessions.values()];
    const longestSession = sess.reduce((m, x) => (x.minutes > (m ? m.minutes : -1) ? x : m), null);
    const lateNight = all.filter(e => { const h = localParts(e).h; return h >= 0 && h < 5; });
    // An album can have several genres ("Jazz, Pop"): a listen counts once for each.
    const genresOf = s => [...new Map(String(s || '').split(',').map(g => g.trim()).filter(Boolean).map(g => [g.toLowerCase(), g])).values()];
    const genreRows = tally(all.flatMap(e => genresOf(e.genre).map(genre => ({ ...e, genre }))), e => e.genre.toLowerCase(), e => ({ genre: e.genre }));
    const decadeRows = tally(all.filter(e => /^\d{4}/.test(e.year || '')), e => String(e.year).slice(0, 3) + '0s', e => ({ decade: String(e.year).slice(0, 3) + '0s' }));
    const whoRows = tally(all.filter(e => e.who), e => String(e.who).toLowerCase(), e => ({ who: e.who }));
    const moodRows = tally(all.filter(e => e.mood), e => e.mood, e => ({ mood: e.mood }));
    const settingRows = tally(all.filter(e => e.setting), e => e.setting, e => ({ setting: e.setting }));
    const fromRows = tally(all.filter(e => e.from), e => String(e.from).toLowerCase(), e => ({ from: e.from }));

    return {
      year, complete,
      behavior: {
        skips: skipped.length,
        skipRate: known.length ? Math.round(skipped.length / known.length * 1000) / 1000 : null,
        earlySkips: skipped.filter(e => e.sec < 10).length,
        avgCompletion: withDur.length ? Math.round(withDur.reduce((s, e) => s + Math.min(1, e.sec / e.dur), 0) / withDur.length * 1000) / 1000 : null,
        fullListens: withDur.filter(e => e.sec >= e.dur * 0.95).length,
        seeks: all.reduce((s, e) => s + (e.seeks || 0), 0),
        pauses: all.reduce((s, e) => s + (e.pauses || 0), 0),
        pauseMinutes: Math.round(all.reduce((s, e) => s + (e.pauseSec || 0), 0) / 6) / 10,
        restarts: all.reduce((s, e) => s + (e.restarts || 0), 0),
        shufflePlays: plays.filter(e => e.shuf === 1).length,
        repeatOnePlays: plays.filter(e => e.how === 'loop').length,
        backgroundMinutes: Math.round(all.reduce((s, e) => s + (e.bg || 0), 0) / 6) / 10,
        lateNightMinutes: Math.round(lateNight.reduce((s, e) => s + e.sec, 0) / 6) / 10,
        how: count(all, e => e.how), devices: count(all, e => e.dev), launch: count(all, e => e.launch),
        installedApp: all.filter(e => e.pwa === 1).length,
      },
      sessions: {
        count: sess.length,
        avgMinutes: sess.length ? Math.round(sess.reduce((s, x) => s + x.minutes, 0) / sess.length * 10) / 10 : 0,
        longest: longestSession && { start: longestSession.start, minutes: Math.round(longestSession.minutes * 10) / 10, plays: longestSession.plays },
      },
      activity: {
        counts: count(acts, e => e.act),
        byMonth: Array.from({ length: 12 }, (_, m) => acts.filter(e => localParts(e).m === m).length),
        discoveriesPreviewed: [...new Set(acts.filter(e => e.act === 'discovery-preview').map(e => e.ref))].length,
      },
      topGenres: genreRows.filter(r => r.plays).slice(0, 10),
      topDecades: decadeRows.filter(r => r.plays).slice(0, 10),
      topMoods: moodRows.slice(0, 6), topSettings: settingRows.slice(0, 6),
      whoPlayed: whoRows, friendsCards: fromRows,
      totals: {
        plays: plays.length,
        minutes: Math.round(all.reduce((s, e) => s + e.sec, 0) / 6) / 10,
        tracks: new Set(plays.map(e => `${e.albumId}/${e.file || e.track}`)).size,
        albums: new Set(plays.map(e => e.albumId || e.album)).size,
        artists: new Set(plays.map(artistKey).filter(Boolean)).size,
        listeningDays: dayList.length,
        longestStreakDays: longest,
      },
      topTracks: trackRows.filter(r => r.plays).slice(0, 10),
      topAlbums: albumRows.filter(r => r.plays).slice(0, 10),
      topArtists: artistRows.filter(r => r.plays).slice(0, 10),
      byMonth, byHour, byWeekday, topDay,
      firstPlay: first && { t: first.t, track: first.track, artist: first.artist, album: first.album },
      sources: {
        library: plays.filter(e => !e.src).length,
        spin: plays.filter(e => e.src === 'spin').length,
        card: plays.filter(e => e.src === 'card').length,
      },
    };
  }

  return { record, stats, exportYear, flushAll };
};
