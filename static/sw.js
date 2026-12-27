/**
 * RETROCHUNG Service Worker
 * - Caches all audio files for the currently-open album on first load
 * - Only ONE album's audio stays cached at a time — opening a new album
 *   evicts the previous album's cached tracks immediately
 * - A time-based expiry (default 24h) is a safety net for the case where
 *   the same album stays open for a long time without switching
 * - Network-first with cache fallback for static assets
 */

const SW_VERSION   = 'retrochung-v1';
const STATIC_CACHE = `${SW_VERSION}-static`;
const AUDIO_CACHE   = `${SW_VERSION}-audio`;
const SHELL_CACHE   = `${SW_VERSION}-shell`;   // the library page itself, so it opens while the server wakes up
const COVER_CACHE   = `${SW_VERSION}-covers`;
const COVER_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const SHELL_WAIT_MS = 1500;
const META_CACHE    = `${SW_VERSION}-meta`;
const META_KEY       = '/__meta__/albums.json';
const CACHE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24h — adjust as needed

// Static assets to cache on install
const STATIC_ASSETS = [
  '/retrochung.html',
];

// ── Install ───────────────────────────────────────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate ──────────────────────────────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.startsWith('retrochung-') && k !== STATIC_CACHE && ![AUDIO_CACHE, META_CACHE, SHELL_CACHE, COVER_CACHE].includes(k))
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  if (e.request.mode === 'navigate' && url.pathname === '/' && !url.search && url.origin === self.location.origin) {
    e.respondWith(libraryPage(e));
    return;
  }

  // Covers are kept for every album (the audio cache below only ever holds one album)
  if (/^\/audio\/[^/]+\/cover\.jpg$/.test(url.pathname)) {
    e.respondWith(coverImage(e));
    return;
  }
  if (url.pathname.startsWith('/fonts/') || /^\/phone(-tilt|-front)?\.(webp|bin)$/.test(url.pathname)) {
    e.respondWith(cacheFirst(e.request, SHELL_CACHE));
    return;
  }

  // Audio — cache-first (once cached, always serve from cache)
  if (url.pathname.startsWith('/audio/')) {
    e.respondWith(cacheFirst(e.request, AUDIO_CACHE));
    return;
  }

  // retrochung.html — network-first with cache fallback
  if (url.pathname.startsWith('/play/') || url.pathname === '/retrochung.html') {
    e.respondWith(networkFirst(e.request, STATIC_CACHE));
    return;
  }

  // Everything else — network only (API calls, gacha, library)
});

// ── The library page ──────────────────────────────────────────────────────────
// The host puts the server to sleep when nobody visits, and waking it takes up to a minute. If it hasn't
// answered within a moment, the last good copy of the page is shown; the request carries on and wakes it.
// Only our own answers count (x-rc): while waking, the host answers with a loading page of its own.
async function libraryPage(e) {
  const cache = await caches.open(SHELL_CACHE), cached = await cache.match('/');
  const net = fetch(e.request).then(r => {
    if (r.type === 'opaqueredirect' || r.redirected) { cache.delete('/'); return r; } // signed out
    if (r.ok && r.headers.get('x-rc')) cache.put('/', r.clone()).catch(() => {});
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  if (!cached) return net;
  const ours = net.then(r => (r.type === 'opaqueredirect' || r.redirected || r.headers.get('x-rc') ? r : cached), () => cached);
  return Promise.race([ours, new Promise(res => setTimeout(() => res(cached), SHELL_WAIT_MS))]);
}

async function coverImage(e) {
  const cache = await caches.open(COVER_CACHE), cached = await cache.match(e.request);
  const load = () => fetch(e.request).then(r => {
    if (r.status === 200 && /^image\//.test(r.headers.get('content-type') || '')) cache.put(e.request, r.clone()).catch(() => {});
    return r;
  });
  if (!cached) return load().catch(() => new Response('', { status: 503 }));
  if (Date.now() - new Date(cached.headers.get('date') || 0) > COVER_REFRESH_MS) e.waitUntil(load().catch(() => {}));
  return cached;
}

// ── Cache strategies ──────────────────────────────────────────────────────────

// Local console logging only — visible in DevTools > Application > Service
// Workers > Console when debugging. The remote terminal-streaming used during
// background-audio diagnosis has been removed.
function swLog(msg){
  console.log(msg);
}

// ── Album cache metadata (tracks which album is cached and when) ────────────
async function getMeta(){
  try {
    const cache = await caches.open(META_CACHE);
    const res   = await cache.match(META_KEY);
    if(!res) return { albums: {} };
    return await res.json();
  } catch(e) { return { albums: {} }; }
}
async function setMeta(meta){
  const cache = await caches.open(META_CACHE);
  await cache.put(META_KEY, new Response(JSON.stringify(meta), {
    headers: { 'Content-Type': 'application/json' }
  }));
}

async function cacheFirst(request, cacheName) {
  // Default Cache API matching is by URL only (Range headers aren't part of
  // the cache key), so a Range request for an already-fully-cached track
  // will still hit the cache entry stored by a prior full (non-Range) fetch.
  const cached = await caches.match(request);
  if (cached) {
    swLog(`[sw] cache HIT: ${new URL(request.url).pathname}`);
    return cached;
  }
  swLog(`[sw] cache MISS, fetching: ${new URL(request.url).pathname}`);
  try {
    const response = await fetch(request);
    // Only 200 (full) responses can be stored via the Cache API.
    // 206 (partial/range) responses throw if you try to cache.put() them —
    // this was silently failing before, so seek-driven audio playback was
    // never actually being cached, only the explicit full-album prefetch was.
    if (response.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone()).catch(()=>{});
    } else if (response.status === 206) {
      swLog(`[sw] got 206 partial, not caching (expected — will be cached on full fetch): ${new URL(request.url).pathname}`);
    }
    return response;
  } catch(e) {
    swLog(`[sw] fetch FAILED: ${new URL(request.url).pathname} — ${e.message}`);
    return new Response('Offline — resource not cached', { status: 503 });
  }
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone()).catch(()=>{});
    }
    return response;
  } catch(e) {
    swLog(`[sw] network-first fetch FAILED, falling back to cache: ${new URL(request.url).pathname}`);
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}

// ── Evict everything except the given albumId ────────────────────────────────
// Reads actual cache keys rather than trusting metadata alone, so eviction is
// correct even if metadata ever falls out of sync.
async function _evictOtherAlbums(keepAlbumId){
  const cache = await caches.open(AUDIO_CACHE);
  const keys  = await cache.keys();
  const keepPrefix = `/audio/${keepAlbumId}/`;
  let evicted = 0;
  for (const req of keys){
    const pathname = new URL(req.url).pathname;
    if (!pathname.startsWith(keepPrefix)){
      await cache.delete(req);
      evicted++;
    }
  }
  if (evicted > 0) swLog(`[sw] evicted ${evicted} cached file(s) from other albums`);
  return evicted;
}

// ── Message handler ───────────────────────────────────────────────────────────
// Player sends album data after load so SW can pre-cache all tracks
self.addEventListener('message', async e => {
  // someone else signed in, or signed out: nothing of theirs stays behind
  if (e.data?.type === 'FORGET') { for (const c of [SHELL_CACHE, COVER_CACHE, AUDIO_CACHE, META_CACHE]) await caches.delete(c); return; }
  if (e.data?.type !== 'CACHE_ALBUM') return;

  const { albumId, tracks, cover } = e.data;
  swLog(`[sw] CACHE_ALBUM received: ${albumId} (${tracks.length} tracks)`);

  // Only one album stays cached at a time — evict everything else immediately
  await _evictOtherAlbums(albumId);

  const meta = await getMeta();
  const now  = Date.now();
  const existing = meta.albums[albumId];

  // Time-based safety net — if this same album's cache is older than the
  // expiry window, wipe it and re-fetch fresh rather than trusting stale bytes.
  if (existing && (now - existing.cachedAt) > CACHE_EXPIRY_MS){
    swLog(`[sw] ${albumId} cache expired (${Math.round((now-existing.cachedAt)/3600000)}h old) — refreshing`);
    const cache = await caches.open(AUDIO_CACHE);
    const keys  = await cache.keys();
    for (const req of keys){
      if (new URL(req.url).pathname.startsWith(`/audio/${albumId}/`)) await cache.delete(req);
    }
  }

  const cache = await caches.open(AUDIO_CACHE);
  const coverUrl = `/audio/${albumId}/cover.jpg`;
  if (cover && !(await caches.match(coverUrl))) {
    fetch(coverUrl).then(r => { if(r.status===200) cache.put(coverUrl, r); }).catch(()=>{});
  }

  (async () => {
    for (const track of tracks) {
      const trackUrl = `/audio/${albumId}/${track.file}`;
      if (await cache.match(trackUrl)) continue;
      try {
        const response = await fetch(trackUrl);
        if (response.status === 200) await cache.put(trackUrl, response);
        swLog(`[sw] cached: ${track.file}`);
      } catch(e) {
        swLog(`[sw] failed to cache: ${track.file} — ${e.message}`);
      }
    }
    swLog(`[sw] album ${albumId} fully cached`);
  })();

  // Record this album as the sole tracked entry
  await setMeta({ albums: { [albumId]: { cachedAt: now } } });
});
