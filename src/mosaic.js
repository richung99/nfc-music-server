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

// Every shard is returned, biggest first; together they fill the square.
function _buildVoronoiPolygons(n, seedStr, size) {
  const r = _mosaicRand(seedStr), count = Math.min(20, Math.max(8, Math.round(n * 1.4)));
  let pts = Array.from({ length: count }, () => [r() * size, r() * size]), polys = [];
  for (let pass = 0; pass < 2; pass++) {
    polys = pts.map((p, i) => {
      let poly = [[0, 0], [size, 0], [size, size], [0, size]];
      for (let j = 0; j < count && poly.length; j++) {
        if (i === j) continue;
        const q = pts[j], nx = q[0] - p[0], ny = q[1] - p[1];
        poly = _clipPolygon(poly, nx, ny, nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2);
      }
      return poly;
    });
    // once, nudge each point to the middle of its shard: no slivers, still irregular
    if (!pass) pts = pts.map((p, i) => polys[i].length ? [0, 1].map(k => polys[i].reduce((a, q) => a + q[k], 0) / polys[i].length) : p);
  }
  return polys.filter(q => q.length > 2).sort((a, b) => _polyArea(b) - _polyArea(a));
}

// Draw one polygon region using a loaded image
function _drawRegion(ctx, poly, img, size) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
  ctx.clip();
  // Draw image scaled to fill the entire square (cover crop)
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();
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
    // Biggest shards first, so every album gets a good piece before any repeats
    polys.forEach((poly, i) => {
      if (imgs.length) { _drawRegion(ctx, poly, imgs[i % imgs.length], size); return; }
      ctx.beginPath();
      poly.forEach((q, k) => ctx[k ? 'lineTo' : 'moveTo'](q[0], q[1]));
      ctx.closePath();
      ctx.fillStyle = ['#2b2f6b', '#7a2d6b', '#23544f', '#6b4a2b', '#3d3f52'][i % 5];
      ctx.fill();
    });

    // Draw seams on top
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = Math.max(1.5, size / 95);
    ctx.lineJoin = 'round';
    polys.forEach(poly => {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
      ctx.stroke();
    });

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
    m.making = m.making || buildMosaic(m.covers, 380, String(id)).then(c => { m.url = c.toDataURL('image/jpeg', 0.9); });
    m.making.then(() => {
      document.querySelectorAll('[data-mos]:empty').forEach(e => { if (e.dataset.mos === id) e.innerHTML = `<img src="${m.url}" alt="">`; });
    }).catch(() => {});
  });
}
