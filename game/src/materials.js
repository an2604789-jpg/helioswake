// 离线程序化材质烘焙与共享绘制原语：FBM/Worley/域扭曲、3D球面行星、Cassini环、陨石、地质层、雾粒与Canvas辅助原语
const cache = new Map();
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const PI2 = Math.PI * 2;

export const Z = 'rgba(0,0,0,0)';
export const OBS = 'rgba(8,15,29,0.88)';
export const BDR = 'rgba(212,163,89,0.48)';
export const lG = (c, x0, y0, x1, y1, s) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [p, k] of s) g.addColorStop(p, k); return g; };
export const rG = (c, x, y, r0, r1, s) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const [p, k] of s) g.addColorStop(p, k); return g; };
export const disc = (c, x, y, r, fill) => { if (fill) c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, PI2); c.fill(); };
export const ring = (c, x, y, r, col, lw = 1.5, dash = null) => {
  c.beginPath(); c.arc(x, y, r, 0, PI2);
  if (dash) c.setLineDash(dash);
  c.strokeStyle = col; c.lineWidth = lw; c.stroke();
  if (dash) c.setLineDash([]);
};
export const poly = (c, pts, fill, col = null, lw = 1) => {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (col) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }
};
export const drawChamferBox = (c, bx, by, w, h, bg, fg, bdr, text, bevel = false) => {
  const ch = 3.5;
  poly(c, [[bx + ch, by], [bx + w - ch, by], [bx + w, by + ch], [bx + w, by + h - ch], [bx + w - ch, by + h], [bx + ch, by + h], [bx, by + h - ch], [bx, by + ch]], bg, bdr, 0.95);
  if (bevel) { c.strokeStyle = 'rgba(254,240,175,0.34)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(bx + ch, by + 0.8); c.lineTo(bx + w - ch, by + 0.8); c.stroke(); }
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, bx + w * 0.5, by + h * 0.5 + 0.4);
};

function hash2(x, y, s) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vNoise(x, y, s, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi), w = (v) => (p > 0 ? ((v % p) + p) % p : v);
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  return mix(mix(hash2(x0, y0, s), hash2(x1, y0, s), fx), mix(hash2(x0, y1, s), hash2(x1, y1, s), fx), fy);
}
export function fbm(x, y, s, oct = 4, p = 0) {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i += 1) { v += vNoise(x * f, y * f, s + i * 19, p * f) * a; n += a; a *= 0.5; f *= 2; }
  return v / n;
}
function ridged(x, y, s, oct = 4, p = 0) {
  let v = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i += 1) { const k = 1 - Math.abs(vNoise(x * f, y * f, s + i * 29, p * f) * 2 - 1); v += k * k * a; n += a; a *= 0.5; f *= 2; }
  return v / n;
}
function worley(x, y, s, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), w = (v) => (p > 0 ? ((v % p) + p) % p : v);
  let f1 = 9, f2 = 9;
  for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
    const cx = w(xi + dx), cy = w(yi + dy);
    const d = Math.hypot(xi + dx + hash2(cx, cy, s) * 0.88 + 0.06 - x, yi + dy + hash2(cx, cy, s + 97) * 0.88 + 0.06 - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2 - f1];
}
function makeBuf(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); return { c, g, img: g.createImageData(w, h) };
}
const setPx = (d, i, r, g, b, a = 255) => { d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = clamp(a, 0, 255); };

/** 烘焙深空丝状星云与暗尘埃带 */
export function getNebulaCanvas(seed = 17) {
  const k = `neb:${seed}`; if (cache.has(k)) return cache.get(k);
  const w = 300, h = 188, b = makeBuf(w, h); if (!b) return null;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const u = x / w, v = y / h, wx = fbm(u * 3.2, v * 2.4, seed + 3, 3), wy = fbm(u * 3.2 + 4.1, v * 2.4 + 2.3, seed + 11, 3);
    const fil = ridged(u * 4.4 + wx * 1.4, v * 3 + wy * 1.4, seed + 23, 4), wm = fbm(u * 2.6 - wy * 0.9, v * 2.1 + wx * 0.9, seed + 41, 3);
    const dst = smooth(clamp((fbm(u * 5.2 + wx, v * 3.6 - wy, seed + 71, 3) - 0.5) * 3.2, 0, 1)), gr = (hash2(x, y, seed + 131) - 0.5) * 4.5;
    const band = Math.exp(-Math.pow((v - 0.56 + (u - 0.5) * 0.42) * 2.7, 2)), vig = 1 - Math.hypot((u - 0.48) * 1.1, (v - 0.5) * 1.15) * 0.55;
    const cy = Math.pow(fil, 2.3) * (0.45 + band * 0.75) * (1 - dst * 0.72), gd = Math.pow(wm, 2.1) * band * (1 - dst * 0.65);
    setPx(b.img.data, (y * w + x) * 4, 4 + vig * 10 + gd * 68 + cy * 14 - dst * 7 + gr, 9 + vig * 18 + gd * 42 + cy * 64 - dst * 9 + gr, 21 + vig * 34 + gd * 16 + cy * 82 - dst * 14 + gr);
  }
  b.g.putImageData(b.img, 0, 0); cache.set(k, b.c); return b.c;
}

/** 烘焙等离子对流米粒太阳光球 */
export function getSolarPhotosphere() {
  if (cache.has('solar')) return cache.get('solar');
  const s = 152, r = s * 0.5, b = makeBuf(s, s); if (!b) return null;
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    const nx = (x - r + 0.5) / r, ny = (y - r + 0.5) / r, rr = nx * nx + ny * ny, i = (y * s + x) * 4;
    if (rr > 1) { b.img.data[i + 3] = 0; continue; }
    const u = nx * 4.2, v = ny * 4.2, qx = fbm(u, v, 31, 3), qy = fbm(u + 3.7, v + 1.9, 53, 3), [f1, edge] = worley(u * 2.1 + qx * 1.6, v * 2.1 + qy * 1.6, 89);
    const gran = clamp(1 - f1 * 0.95 + edge * 0.32 + fbm(u * 3.5, v * 3.5, 107, 3) * 0.25, 0, 1);
    const spot = smooth(clamp((fbm(u * 0.8 + qx, v * 0.8 + qy, 137, 3) - 0.66) * 5, 0, 1));
    const heat = clamp((gran * 0.72 + 0.35 - spot * 0.48) * Math.pow(Math.sqrt(1 - rr), 0.42), 0, 1.15);
    setPx(b.img.data, i, 185 + heat * 95, 62 + Math.pow(heat, 1.35) * 195, 8 + Math.pow(Math.max(0, heat - 0.42), 1.9) * 320, rr > 0.94 ? ((1 - Math.sqrt(rr)) / 0.03) * 255 : 255);
  }
  b.g.putImageData(b.img, 0, 0); cache.set('solar', b.c); return b.c;
}

/** 烘焙 3D 球面 UV + Bump 法线光照行星（欧罗巴冰川裂谷 + 统一光照） */
export function getPlanetSprite(site, sunLocalAngle = 0) {
  const bucket = site.kind === 'ringed' ? Math.round(sunLocalAngle / 0.14) : 0, key = `pl:${site.id}:${bucket}`;
  if (cache.has(key)) return cache.get(key);
  const sz = Math.max(108, Math.min(180, Math.ceil(site.radius * 2.15))), b = makeBuf(sz, sz); if (!b) return null;
  const d = b.img.data, rad = sz * 0.47, cx = sz * 0.5, kind = site.kind;
  const seed = site.id.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 23);
  const [cM, cD, cL] = site.palette.map(hexRgb);
  const la = kind === 'ringed' ? bucket * 0.14 : 0, lx = Math.cos(la) * 0.82, ly = Math.sin(la) * 0.82, lz = 0.57, hL = Math.hypot(lx, ly, lz + 1);
  const hFn = (u, v) => {
    if (kind === 'ringed') {
      const q = fbm(u * 2.2, v * 3.8, seed, 3), q2 = fbm(u * 3.2 + q * 2.2, v * 6.5 - q * 1.4, seed + 17, 3);
      return clamp(0.5 + Math.sin((v * 18 + q2 * 2.6 + Math.exp(-Math.pow((u - 0.34) * 5.2, 2) - Math.pow((v - 0.58) * 9.5, 2)) * 2.2) * 1.51) * 0.34 + (q2 - 0.5) * 0.38, 0, 1);
    }
    if (kind === 'ice' || kind === 'crystal') {
      const w = fbm(u * 4.5, v * 4.5, seed + 11, 3), [, e1] = worley(u * 7.2 + w * 0.5, v * 7.2 - w * 0.4, seed), [, e2] = worley(u * 13 - w * 0.3, v * 13 + w * 0.3, seed + 51);
      return clamp(0.62 + (fbm(u * 9 + w * 0.8, v * 7, seed + 13, 3) - 0.5) * 0.32 - Math.max(smooth(clamp(1 - e1 * 14, 0, 1)) * 0.52, smooth(clamp(1 - e2 * 15, 0, 1)) * 0.28), 0, 1);
    }
    if (kind === 'volcanic') return clamp(fbm(u * 7, v * 7, seed + 7, 4) * 0.85 - smooth(clamp(1 - worley(u * 7.2, v * 7.2, seed)[1] * 9.5, 0, 1)) * 0.55, 0, 1);
    if (kind === 'biome') return fbm(u * 5.4, v * 5.4, seed, 4);
    const f1 = worley(u * 7.5, v * 7.5, seed + 31)[0], cr = f1 < 0.28 ? (f1 < 0.21 ? -Math.cos((f1 / 0.21) * 1.57) * 0.24 : Math.sin(((f1 - 0.21) / 0.07) * 3.14) * 0.12) : 0;
    return clamp(fbm(u * 6.8, v * 6.8, seed, 4) + cr, 0, 1);
  };
  const amp = kind === 'ringed' ? 0.85 : kind === 'ice' || kind === 'crystal' ? 1.45 : kind === 'biome' ? 1.8 : 3.4, eps = 0.012;
  for (let y = 0; y < sz; y += 1) for (let x = 0; x < sz; x += 1) {
    const dx = (x - cx + 0.5) / rad, dy = (y - cx + 0.5) / rad, rr = dx * dx + dy * dy, i = (y * sz + x) * 4;
    if (rr >= 1) { d[i + 3] = 0; continue; }
    const rd = Math.sqrt(rr), nz = Math.sqrt(1 - rr), u = 0.5 + Math.atan2(dx, nz) / Math.PI, v = 0.5 + Math.asin(clamp(dy, -1, 1)) / Math.PI, h0 = hFn(u, v);
    let nx = dx - (hFn(u + eps, v) - h0) * amp, ny = dy - (hFn(u, v + eps) - h0) * amp, nzz = nz;
    const inv = 1 / Math.hypot(nx, ny, nzz); nx *= inv; ny *= inv; nzz *= inv;
    const ndl = nx * lx + ny * ly + nzz * lz, diff = clamp(ndl, 0, 1), term = Math.exp(-Math.pow((ndl - 0.05) * 4.4, 2));
    const fres = Math.pow(1 - nz, 2.7) * clamp(ndl * 1.1 + 0.38, 0.08, 1), spB = Math.max(0, (nx * lx + ny * ly + nzz * (lz + 1)) / hL);
    let cr, cg, cb, em = 0, sp = 0;
    if (kind === 'biome') {
      const ld = h0 > 0.5, cl = smooth(clamp((fbm(u * 7.2 + 0.4, v * 6.2 - 0.2, seed + 61, 3) - 0.56) * 3.4, 0, 1)), k = clamp((h0 - 0.5) * 4, 0, 1);
      cr = mix(ld ? mix(cD[0], cM[0], k) : 14, 240, cl * 0.72); cg = mix(ld ? mix(cD[1], cM[1], k) : 74, 248, cl * 0.72); cb = mix(ld ? mix(cD[2], cM[2], k) : 108, 255, cl * 0.72);
      sp = !ld ? Math.pow(spB, 26) * (1 - cl) * 0.75 : 0;
    } else {
      if (kind === 'volcanic') em = smooth(clamp(1 - worley(u * 7.2, v * 7.2, seed)[1] * 8.5, 0, 1));
      const t1 = clamp(h0 * 1.65, 0, 1), t2 = clamp((h0 - 0.48) * 2, 0, 1);
      cr = mix(mix(cD[0], cM[0], t1), cL[0], t2); cg = mix(mix(cD[1], cM[1], t1), cL[1], t2); cb = mix(mix(cD[2], cM[2], t1), cL[2], t2);
      if (kind === 'ice' || kind === 'crystal') sp = Math.pow(spB, 22) * 0.45;
    }
    const gr = (hash2(x, y, seed + 193) - 0.5) * 8, lit = (0.08 + diff * 0.96) * (0.46 + 0.54 * Math.pow(nz, 0.34));
    const tC = kind === 'ice' || kind === 'abyss' ? [45, 165, 225] : [220, 108, 36], fC = kind === 'ice' || kind === 'crystal' ? [165, 238, 255] : [255, 226, 152];
    setPx(d, i, cr * lit + term * tC[0] * 0.24 + fres * fC[0] * 0.7 + sp * 255 + em * 255 + gr, cg * lit + term * tC[1] * 0.24 + fres * fC[1] * 0.7 + sp * 250 + em * 135 + gr, cb * lit + term * tC[2] * 0.24 + fres * fC[2] * 0.7 + sp * 230 + em * 26 + gr, rd > 0.965 ? ((1 - rd) / 0.035) * 255 : 255);
  }
  b.g.putImageData(b.img, 0, 0); cache.set(key, b.c); return b.c;
}

/** 烘焙丝滑无摩尔纹的 Cassini/Encke 分层行星环贴图 */
export function getSaturnRingCanvas() {
  if (cache.has('rings')) return cache.get('rings');
  const s = 256, c = s * 0.5, b = makeBuf(s, s); if (!b) return null;
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    const r = Math.hypot((x - c + 0.5) / c, (y - c + 0.5) / c), i = (y * s + x) * 4;
    if (r < 0.45 || r > 0.98) { b.img.data[i + 3] = 0; continue; }
    const t = (r - 0.45) / 0.53, cas = 1 - 0.92 * Math.exp(-Math.pow((t - 0.63) / 0.036, 2)), enc = 1 - 0.72 * Math.exp(-Math.pow((t - 0.87) / 0.015, 2));
    const dens = clamp((0.52 + 0.22 * Math.sin(t * 42) + 0.14 * Math.sin(t * 96 + 1.2) + 0.08 * Math.cos(t * 155)) * cas * enc * smooth(clamp(t / 0.09, 0, 1)) * smooth(clamp((1 - t) / 0.09, 0, 1)), 0, 1);
    const icy = t < 0.24 ? 0.52 : t > 0.72 ? 0.30 : 0.08;
    setPx(b.img.data, i, mix(244, 198, icy), mix(196, 232, icy), mix(118, 248, icy), dens * 218);
  }
  b.g.putImageData(b.img, 0, 0); cache.set('rings', b.c); return b.c;
}

/** 烘焙 8 枚 Voronoi 雕刻小行星精灵 */
export function getAsteroidAtlas(seed = 17) {
  const k = `ast:${seed}`; if (cache.has(k)) return cache.get(k);
  const list = [];
  for (let m = 0; m < 8; m += 1) {
    const s = 54, c = s * 0.5, rad = s * 0.42, b = makeBuf(s, s), sd = seed + m * 79; if (!b) return [];
    for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
      const dx = (x - c + 0.5) / rad, dy = (y - c + 0.5) / rad, ang = Math.atan2(dy, dx), dist = Math.hypot(dx, dy), i = (y * s + x) * 4;
      const eR = 0.78 + 0.16 * Math.sin(ang * 3 + m * 1.3) + 0.11 * Math.cos(ang * 5 - m) + 0.07 * fbm(Math.cos(ang) * 2 + 3, Math.sin(ang) * 2 + 3, sd, 2);
      if (dist > eR) { b.img.data[i + 3] = 0; continue; }
      const nd = dist / eR, nz = Math.sqrt(Math.max(0.02, 1 - nd * nd)), u = dx * 2.4 + 4, v = dy * 2.4 + 4;
      const [f1, e1] = worley(u * 1.8, v * 1.8, sd + 11), [fx] = worley((u + 0.06) * 1.8, v * 1.8, sd + 11), [fy] = worley(u * 1.8, (v + 0.06) * 1.8, sd + 11);
      let nx = dx + (fx - f1) * 4.5, ny = dy + (fy - f1) * 4.5, nzz = nz;
      const inv = 1 / Math.hypot(nx, ny, nzz); nx *= inv; ny *= inv; nzz *= inv;
      const lit = clamp(nx * 0.85 + nzz * 0.52, 0, 1), sh = clamp(0.14 + lit * 0.92 + (fbm(u * 4.5, v * 4.5, sd + 37, 3) * 0.28 + (f1 < 0.25 ? -0.35 * (1 - f1 / 0.25) : 0) + (e1 < 0.08 ? -0.1 : 0.06)) * 0.45, 0.05, 1.15);
      setPx(b.img.data, i, 152 * sh + lit * 26, 158 * sh + lit * 18, 172 * sh + lit * 8, nd > 0.92 ? ((1 - nd) / 0.08) * 255 : 255);
    }
    b.g.putImageData(b.img, 0, 0); list.push(b.c);
  }
  cache.set(k, list); return list;
}

/** 烘焙地表 3 层无缝地质材质 */
export function getStrataPatterns(ctx, site) {
  const k = `st:${site.id}`; if (cache.has(k)) return cache.get(k);
  const s = 128, seed = site.id.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 41);
  const [cT, cM, cH] = site.palette.map(hexRgb), isIce = site.kind === 'ice' || site.kind === 'crystal', pats = [];
  for (let L = 0; L < 3; L += 1) {
    const b = makeBuf(s, s); if (!b) return [site.palette[0], site.palette[1], '#071120'];
    for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
      const u = x / s, v = y / s, i = (y * s + x) * 4, g1 = fbm(u * 8, v * 8, seed + L * 37, 3, 8), fn = (hash2(x, y, seed + L * 97) - 0.5) * 14;
      if (L === 0) {
        const cr = smooth(clamp(1 - worley(u * 4, v * 4, seed + 5, 4)[1] * 8.5, 0, 1)), sh = 0.66 + g1 * 0.42 - cr * 0.28;
        setPx(b.img.data, i, mix(cM[0], cT[0], 0.72) * sh + cr * (isIce ? 48 : -18) + fn, mix(cM[1], cT[1], 0.72) * sh + cr * (isIce ? 88 : -14) + fn, mix(cM[2], cT[2], 0.72) * sh + cr * (isIce ? 105 : -10) + fn);
      } else if (L === 1) {
        const bd = 0.5 + 0.5 * Math.sin((v * 8 + u * 2 + fbm(u * 4, v * 4, seed + 59, 3, 4) * 1.9) * PI2);
        const vn = smooth(clamp((ridged(u * 6, v * 6, seed + 83, 3, 6) - 0.78) * 5.2, 0, 1)), sh = 0.45 + bd * 0.38 + g1 * 0.25;
        setPx(b.img.data, i, cM[0] * sh + vn * cH[0] * 0.25 + fn, cM[1] * sh + vn * cH[1] * 0.34 + fn, cM[2] * sh + vn * cH[2] * 0.38 + fn);
      } else {
        const sm = smooth(clamp(1 - worley(u * 5, v * 5, seed + 127, 5)[1] * 9, 0, 1)), gl = hash2(x, y, seed + 163) > 0.992 ? 1 : 0, sh = 0.48 + g1 * 0.52 - sm * 0.32;
        setPx(b.img.data, i, 11 * sh + sm * 18 + gl * 180 + fn * 0.5, 22 * sh + sm * 34 + gl * 145 + fn * 0.5, 40 * sh + sm * 42 + gl * 95 + fn * 0.5);
      }
    }
    b.g.putImageData(b.img, 0, 0); pats.push(ctx.createPattern(b.c, 'repeat') || site.palette[L] || '#071120');
  }
  cache.set(k, pats); return pats;
}

/** 烘焙体积云团雾粒精灵 */
export function getMistPuffSprite(isIce = true) {
  const k = `puff:${isIce ? 'i' : 'h'}`; if (cache.has(k)) return cache.get(k);
  const s = 60, c = s * 0.5, b = makeBuf(s, s); if (!b) return null;
  for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
    const dx = (x - c + 0.5) / c, dy = (y - c + 0.5) / c, dist = Math.hypot(dx, dy), i = (y * s + x) * 4;
    if (dist >= 1) { b.img.data[i + 3] = 0; continue; }
    const n = fbm((dx + 1.5) * 2.6, (dy + 1.5) * 2.6, isIce ? 19 : 57, 4), al = clamp((Math.pow(1 - dist, 1.55) * (0.45 + n * 0.95) - 0.08) * 1.4, 0, 1), lt = clamp(0.55 - dx * 0.45 - dy * 0.25 + n * 0.22, 0.2, 1);
    setPx(b.img.data, i, isIce ? mix(90, 240, lt) : mix(195, 255, lt), isIce ? mix(175, 250, lt) : mix(105, 232, lt), isIce ? mix(225, 255, lt) : mix(52, 148, lt), al * 220);
  }
  b.g.putImageData(b.img, 0, 0); cache.set(k, b.c); return b.c;
}
