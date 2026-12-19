import * as THREE from 'three';
// Процедурні текстури: жодної завантаженої картинки
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export { rng };
function noise2(seed, px, py) { // періодичний value-noise
  const r = rng(seed), g = Float32Array.from({ length: px * py }, r), f = t => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), fx = f(x - xi), fy = f(y - yi);
    const a = (i, j) => g[((j % py + py) % py) * px + ((i % px + px) % px)];
    return (a(xi, yi) * (1 - fx) + a(xi + 1, yi) * fx) * (1 - fy) + (a(xi, yi + 1) * (1 - fx) + a(xi + 1, yi + 1) * fx) * fy;
  };
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function woodCanvas([base, dark, light], W = 512, H = 1024, seed = 7) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  const B = hex(base), D = hex(dark), L = hex(light);
  const warp = noise2(seed, 3, 3), warp2 = noise2(seed + 1, 7, 5), fine = noise2(seed + 2, 190, 7), pore = noise2(seed + 3, 256, 46), tone = noise2(seed + 4, 5, 2);
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 4) {
    const u = i / W, v = j / H;
    const r = u * 9 + warp(u, v) * 5.2 + warp2(u, v) * 1.1;             // річні кільця
    const s = r - Math.floor(r), ring = Math.pow(s, 2.6) * (1 - Math.pow(s, 16));
    const f = fine(u, v), p = pore(u, v) > .8 ? .22 : 0, t = tone(u, v);
    const k1 = Math.min(1, ring * .62 + p * (.4 + ring)), k2 = Math.max(0, f * .38 + t * .35 - ring * .3);
    for (let q = 0; q < 3; q++) d[k + q] = B[q] + (D[q] - B[q]) * k1 + (L[q] - B[q]) * k2;
    d[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}
export function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function floorCanvas() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(21);
  const plank = [0, 1, 2].map(i => woodCanvas([['#a39482', '#83735f', '#b8aa98'], ['#998a78', '#776855', '#ad9f8d'], ['#ab9d8b', '#8b7b67', '#c0b3a2']][i], 256, 1024, 40 + i));
  for (let i = 0; i < 8; i++) { const off = r() * S; for (let k = -1; k < 2; k++) { const y = off + k * S; x.drawImage(plank[(i * 2 + k + 3) % 3], r() * 120, 0, 128, 1024, i * 128, y, 128, S); x.fillStyle = 'rgba(30,22,14,.55)'; x.fillRect(i * 128, y, 128, 2); } x.fillRect(i * 128, 0, 2, S); }
  return c;
}
export function plasterCanvas() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
  const a = noise2(5, 6, 6), b = noise2(6, 26, 26), e = noise2(8, 128, 128);
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) { const v = 232 + a(i / S, j / S) * 14 + b(i / S, j / S) * 6 + e(i / S, j / S) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
export function windowCanvas() { // світло крізь вікно з гілкою
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.filter = 'blur(9px)'; x.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) x.fillRect(250 + i * 270, 130 + j * 262, 246, 238);
  x.filter = 'blur(13px)'; x.strokeStyle = x.fillStyle = 'rgba(0,0,0,.72)'; x.lineCap = 'round'; const r = rng(12);
  const leaf = (px, py, a, l) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.ellipse(l / 2, 0, l / 2, l / 6, 0, 0, 7); x.fill(); x.restore(); };
  const branch = (px, py, a, n) => { x.lineWidth = 7; for (let i = 0; i < n; i++) { const qx = px + Math.cos(a) * 44, qy = py + Math.sin(a) * 44; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); leaf(qx, qy, a + .8, 92); leaf(qx, qy, a - .8, 84); px = qx; py = qy; a += (r() - .45) * .3; } };
  branch(860, 180, 2.6, 9); branch(880, 520, 2.95, 7); return c;
}
export function glowCanvas() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgb(255,255,255)'); g.addColorStop(.12, 'rgb(170,170,170)'); g.addColorStop(.45, 'rgb(60,60,60)'); g.addColorStop(1, 'rgb(12,12,12)'); x.fillStyle = g; x.fillRect(0, 0, 8, 128); return c;
}
