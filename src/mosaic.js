// ── Voronoi mosaic cover art ───────────────────────────────────────────────────
// Builds a canvas element showing album cover fragments arranged in a
// Voronoi mosaic. Each region shows a clipped portion of one album cover.
// Same playlist ID always produces the same geometry.

function _mosaicHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// mulberry32: evenly spread, so shards don't bunch up in one corner
function _mosaicRand(seed) {
  let a = typeof seed === 'string' ? _mosaicHash(seed) : (seed | 0);
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _clipPolygon(poly, nx, ny, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + ny * a[1] - d;
    const db = nx * b[0] + ny * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  return out;
}

const _polyArea = poly => {
  let a = 0;
  poly.forEach(([x1, y1], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; a += x1 * y2 - x2 * y1; });
  return Math.abs(a) / 2;
};

// Every shard is returned, biggest first. Kinsugi, but wired: the cracks between them are left open, a little wider here
// and narrower there, and light in the theme's colour shows through. shard.full is the same shard with no crack.
function _buildVoronoiPolygons(n, seedStr, size) {
  const r = _mosaicRand(seedStr), count = Math.min(20, Math.max(8, Math.round(n * 1.4)));
  let pts = Array.from({ length: count }, () => [r() * size, r() * size]), polys = [];
  const crack = Array.from({ length: count }, () => (0.011 + r() * 0.010) * size); // half of each crack's width comes from either side
  for (let pass = 0; pass < 2; pass++) {
    polys = pts.map((p, i) => {
      let poly = [[0, 0], [size, 0], [size, size], [0, size]], full = poly;
      for (let j = 0; j < count && poly.length; j++) {
        if (i === j) continue;
        const q = pts[j], nx = q[0] - p[0], ny = q[1] - p[1], d = nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2;
        full = _clipPolygon(full, nx, ny, d);
        poly = _clipPolygon(poly, nx, ny, d - (pass ? Math.hypot(nx, ny) * (crack[i] + crack[j]) / 4 : 0));
      }
      poly.full = full;
      return poly;
    });
    // once, nudge each point to the middle of its shard: no slivers, still irregular
    if (!pass) pts = pts.map((p, i) => polys[i].length ? [0, 1].map(k => polys[i].reduce((a, q) => a + q[k], 0) / polys[i].length) : p);
  }
  return polys.filter(q => q.length > 2).sort((a, b) => _polyArea(b) - _polyArea(a));
}

// A shard's outline with its corners cut off square, like a machined plate
function _shardPath(ctx, poly, size) {
  const n = poly.length, rim = p => Math.min(p[0], p[1]) < 0.5 || Math.max(p[0], p[1]) > size - 0.5;
  const toward = (p, q, k) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(k, l / 3) / l; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
  ctx.beginPath();
  poly.forEach((p, i) => {
    const k = rim(p) ? 0 : size * 0.02;
    [toward(p, poly[(i + n - 1) % n], k), toward(p, poly[(i + 1) % n], k)].forEach((q, m) => ctx[i || m ? 'lineTo' : 'moveTo'](q[0], q[1]));
  });
  ctx.closePath();
}

// Main function — returns a Promise<canvas>
// covers: array of image URLs
// size: pixel size of the square canvas
// seed: string (use playlist id)
function buildMosaic(covers, size, seed) {
  if (!covers || !covers.length) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return Promise.resolve(c);
  }

  const polys = _buildVoronoiPolygons(covers.length, seed, size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Load all images in parallel
  const loadImg = url => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

  return Promise.all(covers.map(loadImg)).then(loaded => {
    const imgs = loaded.filter(Boolean);
    const on = v => v > 0.5 && v < size - 0.5;
    const onRim = (p, q) => [0, 1].some(k => !on(p[k]) && Math.abs(p[k] - q[k]) < 0.5);
    // Biggest shards first, so every album gets a good piece before any repeats
    polys.forEach((poly, i) => {
      ctx.save();
      _shardPath(ctx, poly, size);
      ctx.clip();
      if (imgs.length) ctx.drawImage(imgs[i % imgs.length], 0, 0, size, size);
      else { ctx.fillStyle = ['#1b1e2b', '#232738', '#14161f', '#2b3044', '#191c28'][i % 5]; ctx.fillRect(0, 0, size, size); }
      // the picture darkens towards the crack, then turns see-through right at it, so the light spills onto the edge
      ctx.beginPath();
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length];
        if (!onRim(p, q)) { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
      });
      ctx.lineCap = 'round';
      const soft = (from, to, steps, ink) => { ctx.strokeStyle = ink; for (let k = 0; k < steps; k++) { ctx.lineWidth = size * (from + (to - from) * k / (steps - 1)); ctx.stroke(); } };
      soft(0.09, 0.012, 14, 'rgba(4,6,12,0.055)');
      ctx.globalCompositeOperation = 'destination-out';
      soft(0.05, 0.006, 12, 'rgba(0,0,0,0.06)');
      ctx.restore();
    });
    // the wire itself: a white-hot core down the middle of every crack, and a square solder point where they meet
    const joints = [], pad = Math.round(size * 0.026);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = size * 0.0075;
    polys.forEach(({ full }) => full.forEach((p, k) => {
      const q = full[(k + 1) % full.length];
      if (on(p[0]) && on(p[1]) && !joints.some(j => Math.hypot(j[0] - p[0], j[1] - p[1]) < pad * 1.6)) joints.push(p);
      // each crack belongs to two shards and is drawn twice, which is what makes it bright; the rim is left alone
      if (onRim(p, q)) return;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }));
    joints.forEach(p => { ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(p[0] - pad / 2), Math.round(p[1] - pad / 2), pad, pad); });
    // the light behind it all is the element's own background, so it follows the theme
    canvas.style.background = 'var(--ac,#5b8cff)';

    return canvas;
  });
}

// ── A mix's cover, made once and kept ─────────────────────────────────────────
// mosHTML gives the tag to put in the page; mosFill puts the picture in once it is made.
const MOS = {};
const _mosEsc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function mosHTML(id, covers, attrs = '') {
  const m = MOS[id] = MOS[id] || { covers: covers || [] };
  return `<div class="cov mos im" data-mos="${_mosEsc(id)}" ${attrs}>${m.url ? `<img src="${m.url}" alt="">` : ''}</div>`;
}
function mosFill() {
  document.querySelectorAll('[data-mos]:empty').forEach(el => {
    const id = el.dataset.mos, m = MOS[id];
    if (!m) return;
    m.making = m.making || buildMosaic(m.covers, 380, String(id)).then(c => { m.url = c.toDataURL('image/webp', 0.9); });
    m.making.then(() => {
      document.querySelectorAll('[data-mos]:empty').forEach(e => { if (e.dataset.mos === id) e.innerHTML = `<img src="${m.url}" alt="">`; });
    }).catch(() => {});
  });
}
