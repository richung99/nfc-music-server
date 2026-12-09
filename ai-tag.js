// ai-tag.js — asks the user's own AI (see ai-key.js) to tag an album's tracks with
// mood and setting, so the gacha mixes can pick fitting tracks. The AI only sees
// titles, artists and genre (not the audio), so these are educated guesses.
// Results go into each track as `affinities` (what gacha-engine.scoreTrack prefers).
const aiKeys = require('./ai-key');

const MOODS = ['sunny', 'rainy', 'stormy', 'windy', 'snowy', 'cloudy'];
const SETTINGS = ['bedroom', 'cafe', 'drive', 'travel', 'gym', 'work'];
const SPEEDS = ['snail', 'stroll', 'quick', 'fast', 'ultra'];

function prompt(album) {
  const list = album.tracks.map((t, i) => `${i + 1}. "${t.title}"`).join('\n');
  return `Tag each track of this album for a playlist mixer. Judge from the album, artist, genre and track titles.

Album: "${album.title}" by ${album.artist || 'unknown'}${album.genre ? ` (genre: ${album.genre})` : ''}
Tracks:
${list}

For each track pick:
- mood: one or two of ${MOODS.join(', ')} (sunny = happy/bright, rainy = sad/wistful, stormy = intense/angry, windy = restless/airy, snowy = calm/cold/quiet, cloudy = hazy/neutral)
- setting: one or two of ${SETTINGS.join(', ')}
- speed: one of ${SPEEDS.join(', ')} (snail <70bpm, stroll 70-100, quick 100-125, fast 125-150, ultra 150+)

Respond with ONLY this JSON: {"tracks":[{"mood":["rainy"],"setting":["cafe"],"speed":"stroll"}]}
One entry per track, in order.`;
}

const pick = (v, allowed) => (Array.isArray(v) ? v : [v]).map(x => String(x || '').toLowerCase()).filter(x => allowed.includes(x)).slice(0, 2);
function affin(all, chosen) {
  const o = {};
  all.forEach(k => { o[k] = 0.3; });
  chosen.forEach((k, i) => { o[k] = i === 0 ? 0.9 : 0.7; });
  return o;
}

// Mutates album.tracks[i] with affinities + ai tags. Throws AiKeyError on failure.
async function tagAlbum(cred, album) {
  const text = await aiKeys.ask(cred, prompt(album), 200 + album.tracks.length * 40);
  const m = text.match(/\{[\s\S]*\}/);
  let rows;
  try { rows = JSON.parse(m ? m[0] : text).tracks; } catch (_) { rows = null; }
  if (!Array.isArray(rows)) throw new aiKeys.AiKeyError('failed', 'Unreadable AI reply.');
  let n = 0;
  album.tracks.forEach((t, i) => {
    const r = rows[i] || {};
    const mood = pick(r.mood, MOODS), setting = pick(r.setting, SETTINGS);
    if (!mood.length || !setting.length) return;
    t.affinities = { moods: affin(MOODS, mood), settings: affin(SETTINGS, setting) };
    t.ai = { mood, setting, speed: SPEEDS.includes(String(r.speed).toLowerCase()) ? String(r.speed).toLowerCase() : undefined };
    n++;
  });
  return n;
}

module.exports = { tagAlbum };
