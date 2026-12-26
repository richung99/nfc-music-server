// ── Voronoi mosaic cover art ───────────────────────────────────────────────────
// Builds a canvas element showing a mix's album covers fitted together as a
// Voronoi mosaic: one piece per album, small dark gaps between them.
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

const MOSAIC_MAX = 8; // more albums than this and the pieces get too small to recognise

// n pieces of a similar size that fill the square, with a small gap between them.
// Several layouts are tried; the one with the most even, least stretched pieces wins.
function _mosaicPieces(n, seedStr, size) {
  const r = _mosaicRand(seedStr), square = [[0, 0], [size, 0], [size, size], [0, size]], gap = size * 0.014;
  const cut = (pts, inset) => pts.map((p, i) => pts.reduce((poly, q, j) => {
    if (i === j || !poly.length) return poly;
    const nx = q[0] - p[0], ny = q[1] - p[1];
    return _clipPolygon(poly, nx, ny, nx * (p[0] + q[0]) / 2 + ny * (p[1] + q[1]) / 2 - Math.hypot(nx, ny) * inset);
  }, square));
  const centre = poly => {
    let x = 0, y = 0, a = 0;
    poly.forEach(([x1, y1], k) => { const [x2, y2] = poly[(k + 1) % poly.length], c = x1 * y2 - x2 * y1; a += c; x += (x1 + x2) * c; y += (y1 + y2) * c; });
    return [x / (3 * a), y / (3 * a)];
  };
  const box = poly => { const X = poly.map(p => p[0]), Y = poly.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };
  let best = null;
  for (let t = 0; t < 16; t++) {
    let pts = Array.from({ length: n }, () => [r() * size, r() * size]);
    for (let k = 0; k < 3; k++) pts = cut(pts, 0).map((poly, i) => poly.length > 2 ? centre(poly) : pts[i]);
    const whole = cut(pts, 0), areas = whole.map(_polyArea), shape = whole.map(q => { const [a, b, c, d] = box(q); return Math.min(c - a, d - b) / Math.max(c - a, d - b); });
    const score = Math.min(...areas) / Math.max(...areas) + 0.6 * Math.min(...shape);
    if (!best || score > best.score) best = { score, pts };
  }
  return cut(best.pts, gap / 2).map(poly => ({ poly, box: box(poly) }));
}

// Main function — returns a Promise<canvas>
// covers: array of image URLs. size: pixel size of the square canvas. seed: string (use playlist id)
// Each album appears once, zoomed to fit its piece, so every cover can still be recognised.
function buildMosaic(covers, size, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const loadImg = url => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  return Promise.all((covers || []).slice(0, MOSAIC_MAX).map(loadImg)).then(loaded => {
    const imgs = loaded.filter(Boolean); // a cover that won't load leaves its room to the others
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, size, size);
    _mosaicPieces(imgs.length || 5, String(seed), size).forEach(({ poly, box: [x0, y0, x1, y1] }, i) => {
      ctx.save();
      ctx.beginPath();
      poly.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](p[0], p[1]));
      ctx.closePath();
      ctx.clip();
      if (imgs.length) {
        const im = imgs[i], z = Math.max(x1 - x0, y1 - y0), k = z / Math.min(im.width, im.height), w = im.width * k, h = im.height * k;
        ctx.drawImage(im, (x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h);
      } else { ctx.fillStyle = ['#232738', '#2b3044', '#1d2130', '#343a50', '#282d40'][i % 5]; ctx.fillRect(0, 0, size, size); }
      ctx.restore();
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
    m.making = m.making || buildMosaic(m.covers, 380, String(id)).then(c => { m.url = c.toDataURL('image/jpeg', 0.92); });
    m.making.then(() => {
      document.querySelectorAll('[data-mos]:empty').forEach(e => { if (e.dataset.mos === id) e.innerHTML = `<img src="${m.url}" alt="">`; });
    }).catch(() => {});
  });
}
