/**
 * fetch-discoveries.js
 * Runs at 9AM and 9PM via node-cron in server.js.
 * 1. Reads music library to get all unique artists
 * 2. Picks a random artist as seed
 * 3. Asks Deezer for artists related to it that are not in the library
 * 4. For each, takes one of their top tracks that has a 30s preview
 * 5. Collects 3 valid tracks, writes to discoveries.json
 *
 * Everything comes from Deezer's public catalog API, which needs no key or account.
 */

'use strict';

require('dotenv').config();

const fs   = require('fs');
const path = require('path');

const DISCOVERIES_PATH = path.join(__dirname, 'discoveries.json');
const MUSIC_DIR        = path.join(__dirname, 'music');

// ── Helpers ────────────────────────────────────────────────────────────

const DEEZER = 'https://api.deezer.com';

async function fetchJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  const j = await res.json();
  // Deezer answers 200 with {error:{message}} for rate limits and bad requests.
  if (j && j.error) throw new Error(`API error: ${(j.error && j.error.message) || j.error}`);
  return j;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Library artists ───────────────────────────────────────────────────────────

function getLibraryArtists() {
  const artists = new Set();
  if (!fs.existsSync(MUSIC_DIR)) return artists;
  for (const albumId of fs.readdirSync(MUSIC_DIR)) {
    const jsonPath = path.join(MUSIC_DIR, albumId, 'album.json');
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const album = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      if (album.artist) artists.add(album.artist.toLowerCase().trim());
      for (const track of (album.tracks || [])) {
        if (track.artist) artists.add(track.artist.toLowerCase().trim());
      }
    } catch(e) {}
  }
  return artists;
}

function pickRandomArtist(artists) {
  const arr = Array.from(artists);
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── Deezer ─────────────────────────────────────────────────────────────

const norm = s => String(s || '').toLowerCase().trim();

async function findArtistId(name) {
  const data = await fetchJSON(`${DEEZER}/search/artist?q=${encodeURIComponent(name)}&limit=5`);
  const hits = data.data || [];
  const exact = hits.find(h => norm(h.name) === norm(name));
  return (exact || hits[0] || {}).id || null;
}

// Artists Deezer considers related, most similar first.
async function getRelatedArtists(artistId) {
  const data = await fetchJSON(`${DEEZER}/artist/${artistId}/related?limit=30`);
  return (data.data || []).map(a => ({ id: a.id, name: a.name }));
}

// One of the artist's top tracks that has a 30-second preview.
async function getPreviewTrack(artistId) {
  const data = await fetchJSON(`${DEEZER}/artist/${artistId}/top?limit=10`);
  const withPreview = (data.data || []).filter(t => t.preview && t.preview.length > 0);
  if (!withPreview.length) return null;
  const t = withPreview.slice(0, 5)[Math.floor(Math.random() * Math.min(5, withPreview.length))];
  return {
    title:      t.title,
    previewUrl: t.preview.replace(/^http:\/\//, 'https://'),
    albumTitle: (t.album && t.album.title) || null,
    albumCover: (t.album && t.album.cover_medium) || null,
    deezerUrl:  t.link || null,
  };
}

// ── Load / save seen artist history ──────────────────────────────────────────
const HISTORY_SIZE = 30; // remember last 30 surfaced artists

function loadSeenArtists() {
  try {
    const state = JSON.parse(fs.readFileSync(DISCOVERIES_PATH, 'utf-8'));
    return new Set((state.seenArtists || []).map(a => a.toLowerCase().trim()));
  } catch(e) { return new Set(); }
}

function saveSeenArtists(seenArtists, state) {
  state.seenArtists = Array.from(seenArtists).slice(-HISTORY_SIZE);
}

// ── Main ─────────────────────────────────────────────────────────────

// Pure generator: given the artists a library holds and the artists already surfaced, find up to 3
// new ones with a playable preview. Used for the shared household library and for each Drive user.
async function generate(libraryArtists, seenArtists) {
  const discoveries = [];
  const usedSeeds   = new Set();
  // Exclude: library artists + previously surfaced artists
  const usedArtists = new Set([...libraryArtists, ...seenArtists]);
  const artistArr   = Array.from(libraryArtists);

  let attempts = 0;
  while (discoveries.length < 3 && attempts < 15) {
    attempts++;

    const available = artistArr.filter(a => !usedSeeds.has(a));
    if (!available.length) break;
    const seedArtist = available[Math.floor(Math.random() * available.length)];
    usedSeeds.add(seedArtist);
    console.log(`[discoveries] Seed artist: ${seedArtist}`);

    let related;
    try {
      const id = await findArtistId(seedArtist);
      if (!id) { console.log(`[discoveries] ${seedArtist} not found on Deezer — skipping`); continue; }
      await sleep(250);
      related = await getRelatedArtists(id);
    } catch(e) {
      console.error('[discoveries] Deezer error:', e.message);
      continue;
    }

    // Skip the 5 most obvious matches — go deeper into the list
    const fresh      = related.filter(a => !usedArtists.has(norm(a.name)));
    const candidates = related.slice(5).filter(a => !usedArtists.has(norm(a.name)));
    const pool       = candidates.length >= 3 ? candidates : fresh;

    for (const candidate of pool) {
      if (discoveries.length >= 3) break;
      await sleep(250);
      try {
        const track = await getPreviewTrack(candidate.id);
        if (!track) {
          console.log(`[discoveries] No preview for ${candidate.name} — skipping`);
          continue;
        }
        usedArtists.add(norm(candidate.name));
        seenArtists.add(norm(candidate.name));
        discoveries.push({
          artist:     candidate.name,
          similarTo:  seedArtist,
          track:      track.title,
          album:      track.albumTitle,
          albumCover: track.albumCover,
          previewUrl: track.previewUrl,
          deezerUrl:  track.deezerUrl,
        });
        console.log(`[discoveries] Added: ${candidate.name} — ${track.title} (via ${seedArtist})`);
        break;
      } catch(e) {
        console.log(`[discoveries] Error processing ${candidate.name}:`, e.message);
      }
    }
  }

  return { discoveries, seedArtists: Array.from(usedSeeds).slice(0, discoveries.length), seen: seenArtists };
}

// No key or account is needed, so the feed is always available.
const enabled = () => true;

// Single-household mode: library is music/, state is discoveries.json.
async function fetchDiscoveries() {
  console.log('[discoveries] Starting discovery fetch...');
  const libraryArtists = getLibraryArtists();
  if (libraryArtists.size === 0) {
    console.log('[discoveries] No library artists found, skipping.');
    return;
  }
  const r = await generate(libraryArtists, loadSeenArtists());
  if (r.discoveries.length === 0) {
    console.log('[discoveries] No valid discoveries found.');
    return;
  }
  const state = { discoveries: r.discoveries, generatedAt: new Date().toISOString(), seedArtists: r.seedArtists };
  saveSeenArtists(r.seen, state);
  fs.writeFileSync(DISCOVERIES_PATH, JSON.stringify(state, null, 2));
  console.log(`[discoveries] Wrote ${r.discoveries.length} discoveries to discoveries.json`);
  return state;
}

module.exports = { fetchDiscoveries, generate, enabled, HISTORY_SIZE };
