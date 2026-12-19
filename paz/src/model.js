// Чиста логіка: стан → деталі, ціна, розкрій. Без Three.js, розміри в мм.
export const T = 18, BACK = 4, GAP = 2;
export const LIM = { w: [400, 3600], h: [400, 2700], d: [240, 620] };
export const MAX_SPAN = 900, MIN_SPAN = 250, MIN_CELL = 150;

export const WOODS = {
  oak:    { name: 'Дуб натуральний', price: 1450, wood: ['#c79a62', '#a87842', '#dcb682'] },
  walnut: { name: 'Горіх',           price: 1820, wood: ['#6f4a30', '#472c1b', '#8e6343'] },
  ash:    { name: 'Ясен світлий',    price: 1380, wood: ['#dccbb0', '#bfa987', '#ebdfc9'] },
  smoked: { name: 'Дуб копчений',    price: 1690, wood: ['#4a3c32', '#2c231d', '#655346'] },
  white:  { name: 'Білий матовий',   price: 780,  flat: '#eceae4' },
  graph:  { name: 'Графіт матовий',  price: 840,  flat: '#34383b' },
  pine:   { name: 'Хвойний зелений', price: 890,  flat: '#2f4a40' },
  brick:  { name: 'Теракота',        price: 890,  flat: '#a5502f' },
};
export const TYPES = {
  open: 'Ніша', door: 'Дверцята', glass: 'Скло', drawer: 'Шухляди', rail: 'Штанга',
};
export const BASES = { legs: 'Ніжки', plinth: 'Цоколь', wall: 'На стіні' };
export const baseH = s => s.base === 'legs' ? 130 : s.base === 'plinth' ? 70 : 0;
export const liftH = s => s.base === 'wall' ? 320 : 0;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const minCols = w => Math.max(1, Math.ceil((w - T) / (MAX_SPAN + T)));
export const maxCols = w => Math.max(1, Math.floor((w - T) / (MIN_SPAN + T)));
export const inner = s => s.h - baseH(s) - 2 * T;
export const maxRows = s => Math.max(1, Math.floor((inner(s) + T) / (MIN_CELL + T)));

// Приводить будь-який стан до такого, який можна виготовити
export function normalize(s) {
  for (const k of ['w', 'h', 'd']) s[k] = clamp(Math.round((+s[k] || LIM[k][0]) / 10) * 10, ...LIM[k]);
  if (!WOODS[s.body]) s.body = 'oak';
  if (!WOODS[s.front]) s.front = s.body;
  if (!BASES[s.base]) s.base = 'legs';
  if (!Array.isArray(s.cols) || !s.cols.length) s.cols = [['open']];
  const a = minCols(s.w), b = maxCols(s.w);
  while (s.cols.length < a) s.cols.push([...s.cols[s.cols.length - 1]]);
  while (s.cols.length > b) s.cols.pop();
  const mr = maxRows(s);
  s.cols = s.cols.map(c => c.slice(0, mr).map(t => TYPES[t] ? t : 'open'));
  s.cols.forEach(c => { if (!c.length) c.push('open'); });
  return s;
}

export function cells(s) {
  const n = s.cols.length, sw = (s.w - (n + 1) * T) / n, y0 = liftH(s) + baseH(s) + T, H = inner(s), out = [];
  s.cols.forEach((col, i) => {
    const r = col.length, ch = (H - (r - 1) * T) / r;
    col.forEach((type, j) => out.push({
      i, j, type, w: sw, h: ch, d: s.d,
      x: -s.w / 2 + T + i * (sw + T) + sw / 2,
      y: y0 + H - j * (ch + T) - ch / 2,
    }));
  });
  return out;
}
export const doorLeaves = c => c.w > 600 ? 2 : 1;
export const drawerCount = c => Math.max(1, Math.round(c.h / 260));

// Усі деталі: p — центр, s — габарити [x,y,z]
export function parts(s) {
  const out = [], n = s.cols.length, y0 = liftH(s) + baseH(s), bodyH = s.h - baseH(s);
  const add = (name, size, p, o = {}) => out.push({ name, s: size, p, mat: 'body', ...o });
  add('Кришка', [s.w, T, s.d], [0, y0 + bodyH - T / 2, s.d / 2], { ex: [0, 1, 0] });
  add('Дно', [s.w, T, s.d], [0, y0 + T / 2, s.d / 2], { ex: [0, -.35, 0] });
  const sw = (s.w - (n + 1) * T) / n;
  for (let i = 0; i <= n; i++) {
    const x = -s.w / 2 + T / 2 + i * (sw + T), side = i === 0 || i === n;
    add(side ? 'Боковина' : 'Перегородка', [T, bodyH - 2 * T, s.d], [x, y0 + bodyH / 2, s.d / 2], { ex: [x / (s.w / 2), 0, 0] });
  }
  if (s.back) add('Задня стінка', [s.w - 4, bodyH - 4, BACK], [0, y0 + bodyH / 2, BACK / 2], { mat: 'body', back: true, ex: [0, 0, 0] });
  for (const c of cells(s)) {
    const cx = c.x / (s.w / 2), cell = c.i + '-' + c.j;
    if (c.j > 0) add('Полиця', [c.w, T, s.d - 22], [c.x, c.y + c.h / 2 + T / 2, (s.d - 22) / 2], { ex: [cx, .12 + (c.y - y0) / bodyH * .5, .25], shelf: true });
    if (c.type === 'door' || c.type === 'glass') {
      const k = doorLeaves(c), fw = (c.w - GAP * (k + 1)) / k;
      for (let q = 0; q < k; q++) {
        const hinge = k === 2 ? (q ? 1 : -1) : (c.i < n / 2 ? -1 : 1);
        add(c.type === 'glass' ? 'Скляні дверцята' : 'Дверцята', [fw, c.h - 2 * GAP, c.type === 'glass' ? 6 : T],
          [c.x - c.w / 2 + GAP + fw / 2 + q * (fw + GAP), c.y, s.d - (c.type === 'glass' ? 6 : T) / 2],
          { mat: c.type === 'glass' ? 'glass' : 'front', hinge, cell, front: true, ex: [cx * .9, .1, 1.5] });
      }
    }
    if (c.type === 'drawer') {
      const k = drawerCount(c), fh = (c.h - GAP * (k + 1)) / k, bd = s.d - T - 30, bh = Math.max(70, fh - 60), bw = c.w - 26;
      for (let q = 0; q < k; q++) {
        const y = c.y + c.h / 2 - GAP - fh / 2 - q * (fh + GAP), g = { cell, drawer: q, ex: [cx * .9, .1, 1.5] }, zf = s.d - T, yb = y - fh / 2 + 18 + bh / 2;
        add('Фасад шухляди', [c.w - 2 * GAP, fh, T], [c.x, y, s.d - T / 2], { ...g, mat: 'front', front: true });
        for (const m of [-1, 1]) add('Бік шухляди', [12, bh, bd], [c.x + m * (bw / 2 - 6), yb, zf - bd / 2], { ...g, mat: 'box' });
        add('Задник шухляди', [bw - 24, bh, 12], [c.x, yb, zf - bd + 6], { ...g, mat: 'box' });
        add('Дно шухляди', [bw - 24, 6, bd - 12], [c.x, yb - bh / 2 + 5, zf - (bd - 12) / 2], { ...g, mat: 'box' });
      }
    }
  }
  if (s.base === 'plinth') add('Цоколь', [s.w - 60, 70, 18], [0, 35, s.d - 60], { ex: [0, -.35, .6] }), add('Цоколь', [s.w - 60, 70, 18], [0, 35, 40], { ex: [0, -.35, 0] });
  return out;
}

// Аркуш розкрою: однакові деталі згруповані
export function cutlist(s) {
  const m = new Map();
  for (const p of parts(s)) {
    const [a, b, t] = p.s.map(Math.round).sort((x, y) => y - x);
    const mat = p.back ? 'back' : p.mat, key = [p.name, a, b, t, mat].join('|');
    const e = m.get(key) || { name: p.name, a, b, t, mat, n: 0 };
    e.n++; m.set(key, e);
  }
  return [...m.values()];
}
export const matName = (s, m) => m === 'body' ? WOODS[s.body].name : m === 'front' ? WOODS[s.front].name : m === 'glass' ? 'Скло загартоване' : m === 'box' ? 'Фанера березова' : 'ХДФ у колір корпусу';

export function price(s) {
  const cost = { body: WOODS[s.body].price, front: WOODS[s.front].price * 1.25, glass: 2100, box: 520, back: 260 };
  const rho = { body: 720, front: 720, glass: 2500, box: 650, back: 850 };
  const sum = { body: 0, front: 0, box: 0 }; let edge = 0, kg = 0, area = 0, pcs = 0;
  for (const e of cutlist(s)) {
    const a = e.a * e.b / 1e6 * e.n;
    const g = e.mat === 'front' || e.mat === 'glass' ? 'front' : e.mat === 'box' ? 'box' : 'body';
    sum[g] += a * cost[e.mat] * 1.12; kg += a * e.t / 1000 * rho[e.mat]; pcs += e.n; area += a;
    if (e.mat === 'body' || e.mat === 'front') edge += 2 * (e.a + e.b) / 1000 * e.n;
  }
  let hw = s.base === 'legs' ? legsX(s).length * 2 * 190 : s.base === 'wall' ? (s.cols.length + 1) * 160 : 240;
  for (const c of cells(s)) {
    if (c.type === 'door' || c.type === 'glass') hw += doorLeaves(c) * (c.h > 1200 ? 4 : 2) * 115;
    if (c.type === 'drawer') hw += drawerCount(c) * 640;
    if (c.type === 'rail') hw += 310;
  }
  if (s.led) hw += s.w / 1000 * s.cols.length * 160 + 900;
  const rows = [['Корпус і полиці', sum.body], ['Фасади', sum.front], ['Короби шухляд', sum.box], ['Кромка, ' + Math.round(edge) + ' м', edge * 38], ['Фурнітура' + (s.led ? ' і світло' : ''), hw]];
  const work = rows.reduce((a, r) => a + r[1], 0) * .42 + 1400;
  rows.push(['Робота майстерні', work]);
  const clean = rows.filter(r => r[1] > 0).map(r => [r[0], Math.round(r[1] / 10) * 10]);
  return { rows: clean, total: clean.reduce((a, r) => a + r[1], 0), kg: Math.round(kg), pcs, area, days: 12 + Math.ceil(pcs / 9) };
}
export function legsX(s) {
  const k = Math.max(2, Math.ceil(s.w / 1300) + 1), m = 70;
  return Array.from({ length: k }, (_, i) => -s.w / 2 + m + i * (s.w - 2 * m) / (k - 1));
}

export const PRESETS = {
  'Бібліотека': { w: 2700, h: 2300, d: 320, body: 'oak', front: 'oak', base: 'plinth', back: true, wall: 'moss', cols: [['open', 'open', 'open', 'open', 'door'], ['open', 'open', 'glass', 'drawer'], ['open', 'glass', 'open', 'drawer'], ['open', 'open', 'open', 'open', 'door']] },
  'ТВ-тумба': { w: 2200, h: 560, d: 420, body: 'walnut', front: 'walnut', base: 'legs', back: true, wall: 'clay', cols: [['drawer'], ['open', 'open'], ['door']] },
  'Передпокій': { w: 1800, h: 2200, d: 400, body: 'ash', front: 'pine', base: 'plinth', back: true, wall: 'chalk', cols: [['open', 'door', 'door', 'drawer'], ['rail'], ['door', 'open', 'drawer', 'open']] },
  'Гардероб': { w: 3000, h: 2500, d: 600, body: 'smoked', front: 'smoked', base: 'plinth', back: true, wall: 'sand', cols: [['rail', 'drawer'], ['open', 'open', 'open', 'drawer'], ['glass', 'drawer'], ['rail', 'rail']] },
  'Навісна': { w: 1600, h: 900, d: 300, body: 'oak', front: 'brick', base: 'wall', back: false, wall: 'ink', cols: [['open', 'door'], ['door', 'open'], ['open', 'open', 'open']] },
};
export const WALLS = { moss: ['Мох', '#5b6d5c'], clay: ['Глина', '#b98568'], chalk: ['Крейда', '#d9d8d2'], sand: ['Пісок', '#b7a78d'], ink: ['Чорнило', '#33455a'], plum: ['Слива', '#5d3f4c'] };

// Стан у посиланні: короткий рядок замість JSON
const TK = { open: 'o', door: 'd', glass: 'g', drawer: 's', rail: 'r' }, KT = Object.fromEntries(Object.entries(TK).map(e => e.reverse()));
export const encode = s => [s.w, s.h, s.d, s.body, s.front, s.base, s.wall, +s.back, +s.led, s.cols.map(c => c.map(t => TK[t]).join('')).join('-')].join('.');
export function decode(str) {
  const a = str.split('.'); if (a.length !== 10) return null;
  return normalize({ w: +a[0], h: +a[1], d: +a[2], body: a[3], front: a[4], base: a[5], wall: WALLS[a[6]] ? a[6] : 'moss', back: a[7] === '1', led: a[8] === '1', cols: a[9].split('-').slice(0, 14).map(c => [...c].map(k => KT[k] || 'open')) });
}
