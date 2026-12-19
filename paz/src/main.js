import * as M from './model.js';
import { createScene } from './scene.js';
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const nf = n => Math.round(n).toLocaleString('uk-UA'), cm = v => (v / 10).toLocaleString('uk-UA');
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
let s = M.decode(location.hash.slice(1)) || M.normalize({ ...structuredClone(M.PRESETS['Бібліотека']), led: false });
s.fill = true;
let sel = null, scene;
const root = $('#stage');

try { scene = createScene($('#gl'), { onPick, onFrame: overlay }); }
catch (e) { console.error(e); document.body.classList.add('nogl'); }

/* ---------- кнопки вибору ---------- */
const radio = (host, map, get, set, render) => {
  host.innerHTML = Object.entries(map).map(([k, v]) => `<button type="button" role="radio" data-k="${k}">${render(k, v)}</button>`).join('');
  host.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set(b.dataset.k); apply(); } });
  host.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault();
    const l = $$('button', host), n = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; n.focus(); n.click();
  });
  host.sync = () => { const v = get(); $$('button', host).forEach(b => { const on = b.dataset.k === v; b.setAttribute('aria-checked', on); b.tabIndex = on || (!v && b === host.firstElementChild) ? 0 : -1; }); };
  return host;
};
const swatch = (k, v) => {
  let bg = v.flat || v.wood[0];
  if (scene) { scene.material(k); if (v.canvas) { const c = document.createElement('canvas'); c.width = c.height = 96; c.getContext('2d').drawImage(v.canvas, 40, 60, 230, 230, 0, 0, 96, 96); bg = `url(${c.toDataURL()}) center/cover`; } }
  return `<i style="background:${bg}"></i><span>${v.name}</span>`;
};
const icon = {
  open: '<path d="M4 4h16v16H4z"/>', door: '<path d="M4 4h16v16H4zM12 4v16M9.5 10v4M14.5 10v4"/>', glass: '<path d="M4 4h16v16H4zM8 13l5-5M9 17l8-8"/>',
  drawer: '<path d="M4 4h16v16H4zM4 12h16M10 8h4M10 16h4"/>', rail: '<path d="M4 4h16v16H4zM4 8h16M9 8v2l-3 5h6l-3-5M16 8v2l-2 5h4l-2-5"/>',
};
const preset = () => Object.keys(M.PRESETS).find(k => M.encode({ ...M.PRESETS[k], led: s.led }) === M.encode(s)) || null;
const radios = [
  radio($('#body'), M.WOODS, () => s.body, k => { if (s.front === s.body) s.front = k; s.body = k; }, swatch),
  radio($('#front'), M.WOODS, () => s.front, k => { s.front = k; }, swatch),
  radio($('#base'), M.BASES, () => s.base, k => { s.base = k; }, (k, v) => v),
  radio($('#wall'), M.WALLS, () => s.wall, k => { s.wall = k; }, (k, v) => `<i style="background:${v[1]}"></i><span>${v[0]}</span>`),
  radio($('#types'), M.TYPES, () => sel && s.cols[sel.i]?.[sel.j], k => { if (sel) s.cols[sel.i][sel.j] = k; }, (k, v) => `<svg viewBox="0 0 24 24">${icon[k]}</svg>${v}`),
  radio($('#presets'), M.PRESETS, preset, k => { s = Object.assign(M.normalize({ ...structuredClone(M.PRESETS[k]), led: s.led }), { fill: s.fill }); sel = null; queueMicrotask(() => scene?.view(s)); }, k => k),
];

/* ---------- розміри ---------- */
for (const k of ['w', 'h', 'd']) {
  const r = $('#r-' + k), n = $('#n-' + k);
  [r.min, r.max] = M.LIM[k]; r.step = 10; [n.min, n.max] = M.LIM[k].map(v => v / 10); n.step = 1;
  r.addEventListener('input', () => { s[k] = +r.value; apply(); });
  r.addEventListener('change', () => scene?.view(s));
  n.addEventListener('change', () => { s[k] = (+n.value || s[k] / 10) * 10; M.normalize(s); n.value = s[k] / 10; apply(); scene?.view(s); });
}
const stepper = (id, dec, inc) => { $(id + ' [data-d="-1"]').addEventListener('click', () => { dec(); apply(); }); $(id + ' [data-d="1"]').addEventListener('click', () => { inc(); apply(); }); };
stepper('#cols', () => s.cols.pop(), () => s.cols.push([...s.cols[s.cols.length - 1]]));
stepper('#rows', () => { const c = s.cols[sel.i]; c.splice(sel.j, 1); sel.j = Math.min(sel.j, c.length - 1); }, () => s.cols[sel.i].splice(sel.j + 1, 0, 'open'));
$('#back').addEventListener('change', e => { s.back = e.target.checked; apply(); });
$('#fill').addEventListener('change', e => { s.fill = e.target.checked; apply(); });

/* ---------- дії над сценою ---------- */
const toggle = (id, fn) => $(id).addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); fn(on); scene?.wake(); });
toggle('#t-open', v => { scene.goal.all = +v; });
toggle('#t-ex', v => { scene.goal.explode = +v; if (v) pick(null); root.classList.toggle('ex', v); scene.view(s, v ? { az: .62, pol: 1.22 } : {}); });
toggle('#t-led', v => { s.led = v; apply(); });
toggle('#t-eve', v => { scene.goal.eve = +v; if (v && !s.led) { s.led = true; apply(); } });
toggle('#t-dim', v => root.classList.toggle('nodim', !v));

function onPick(c) { pick(c && sel && c.i === sel.i && c.j === sel.j ? null : c); }
function pick(c) { sel = c ? { i: c.i, j: c.j } : null; scene?.select(sel); syncUI(); if (sel && innerWidth < 900) $('#cell').scrollIntoView({ block: 'start', behavior: 'smooth' }); }

/* ---------- застосування стану ---------- */
let queued = false, saveT, shown = 0, rollR, pr;
function apply() {
  M.normalize(s); if (sel && !s.cols[sel.i]?.[sel.j]) sel = null;
  if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; scene?.build(s); scene?.select(sel); overlay(); }); }
  syncUI(); clearTimeout(saveT); saveT = setTimeout(() => history.replaceState(null, '', '#' + M.encode(s)), 250);
}
function syncUI() {
  for (const k of ['w', 'h', 'd']) {
    const r = $('#r-' + k), [a, b] = M.LIM[k]; r.value = s[k]; r.style.setProperty('--p', (s[k] - a) / (b - a) * 100 + '%'); r.setAttribute('aria-valuetext', cm(s[k]) + ' см');
    if (document.activeElement !== $('#n-' + k)) $('#n-' + k).value = s[k] / 10;
  }
  radios.forEach(r => r.sync()); $('#back').checked = s.back; $('#fill').checked = s.fill; $('#t-led').setAttribute('aria-pressed', !!s.led);
  const cells = M.cells(s), n = s.cols.length, a = M.minCols(s.w), b = M.maxCols(s.w);
  $('#cols output').textContent = n; $('#cols [data-d="-1"]').disabled = n <= a; $('#cols [data-d="1"]').disabled = n >= b;
  $('#cols-note').textContent = n <= a && a > 1 ? `Менше ${a} не можна: полиця довша за 90 см прогнеться` : `Ширина секції ${cm(Math.round(cells[0].w))} см`;
  $('#cell').classList.toggle('on', !!sel);
  if (sel) {
    const c = cells.find(q => q.i === sel.i && q.j === sel.j), m = s.cols[sel.i].length;
    $('#cell-t').textContent = `Секція ${sel.i + 1}, комірка ${sel.j + 1}`; $('#cell-s').textContent = `${cm(Math.round(c.w))} × ${cm(Math.round(c.h))} × ${cm(s.d)} см`;
    $('#rows output').textContent = m; $('#rows [data-d="-1"]').disabled = m < 2; $('#rows [data-d="1"]').disabled = m >= M.maxRows(s);
  }
  pr = M.price(s);
  $('#bill').innerHTML = pr.rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${nf(r[1])} ₴</td></tr>`).join('');
  $('#meta').textContent = `${pr.pcs} ${plural(pr.pcs, 'деталь', 'деталі', 'деталей')}, ${pr.kg} кг, ${days()}`;
  cancelAnimationFrame(rollR); const from = shown, t0 = performance.now(), quick = !from || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const f = t => { const k = quick ? 1 : Math.min(1, Math.max(0, (t - t0) / 380)); shown = from + (pr.total - from) * (1 - Math.pow(1 - k, 3)); $('#price').textContent = nf(shown) + ' ₴'; if (k < 1) rollR = requestAnimationFrame(f); }; f(t0);
}
const days = () => `${pr.days} ${plural(pr.days, 'день', 'дні', 'днів')}`;

/* ---------- розмірні лінії та ручки ---------- */
function overlay() {
  if (!scene) return;
  const P = scene.project, y0 = M.liftH(s), W = s.w / 2, top = y0 + s.h, off = 110;
  const L = [['w', P(-W, top + off, s.d), P(W, top + off, s.d), P(-W, top, s.d), P(W, top, s.d)], ['h', P(-W - off, y0, s.d), P(-W - off, top, s.d), P(-W, y0, s.d), P(-W, top, s.d)], ['d', P(W + off, y0, 0), P(W + off, y0, s.d), P(W, y0, 0), P(W, y0, s.d)]];
  let h = '';
  for (const [k, a, b, c, d] of L) {
    h += `<path d="M${a}L${b}M${c}L${a}M${d}L${b}"/><circle cx="${a[0]}" cy="${a[1]}" r="2.5"/><circle cx="${b[0]}" cy="${b[1]}" r="2.5"/>`;
    const t = $('#l-' + k); t.textContent = cm(s[k]) + ' см'; t.style.transform = `translate(${(a[0] + b[0]) / 2}px,${(a[1] + b[1]) / 2}px) translate(-50%,-50%)`;
  }
  $('#dims').innerHTML = h; const hr = P(W, y0 + s.h / 2, s.d), ht = P(W * .5, top, s.d);
  $('#g-w').style.transform = `translate(${hr[0]}px,${hr[1]}px) translate(-50%,-50%)`; $('#g-h').style.transform = `translate(${ht[0]}px,${ht[1]}px) translate(-50%,-50%)`;
}
for (const [id, k] of [['#g-w', 'w'], ['#g-h', 'h']]) {
  const g = $(id); let st = null;
  g.addEventListener('pointerdown', e => {
    g.setPointerCapture(e.pointerId); const a = scene.project(0, 500, s.d), b = k === 'w' ? scene.project(100, 500, s.d) : scene.project(0, 600, s.d);
    st = { p: [e.clientX, e.clientY], v: s[k], d: [(b[0] - a[0]) / 100, (b[1] - a[1]) / 100] }; e.preventDefault();
  });
  g.addEventListener('pointermove', e => {
    if (!st) return; const q = ((e.clientX - st.p[0]) * st.d[0] + (e.clientY - st.p[1]) * st.d[1]) / (st.d[0] ** 2 + st.d[1] ** 2);
    s[k] = st.v + q * (k === 'w' ? 2 : 1); apply();
  });
  const end = () => { if (st) { st = null; scene.view(s); } }; g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('keydown', e => { const d = { ArrowRight: 50, ArrowUp: 50, ArrowLeft: -50, ArrowDown: -50 }[e.key]; if (d) { e.preventDefault(); s[k] += d; apply(); scene.view(s); } });
}

/* ---------- специфікація ---------- */
function front2d() {
  const p = 240, lift = M.liftH(s), y = v => s.h - v + lift, X = v => v + s.w / 2;
  const R = (x, yy, w, h, c) => `<rect class="${c}" x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/>`;
  let o = '';
  for (const q of M.parts(s)) if (q.mat !== 'box' && !q.back) o += R(X(q.p[0] - q.s[0] / 2), y(q.p[1] + q.s[1] / 2), q.s[0], q.s[1], q.front ? 'f' : 'b');
  if (s.base === 'legs') for (const x of M.legsX(s)) o += R(X(x - 12), s.h - 130, 24, 130, 'b');
  for (const c of M.cells(s)) if (c.type === 'rail') o += `<path d="M${X(c.x - c.w / 2)} ${y(c.y + c.h / 2 - 70)}h${c.w}"/>`;
  const fs = Math.max(s.w, s.h) * .042;
  for (const c of M.cells(s).filter(c => !c.j)) o += `<text font-size="${fs * .8}" text-anchor="middle" x="${X(c.x)}" y="${s.h + fs * 1.5}">${Math.round(c.w)}</text>`;
  o += `<path class="dm" d="M0 -50H${s.w}M0 -80v60M${s.w} -80v60M-50 0V${s.h}M-80 0h60M-80 ${s.h}h60"/><text font-size="${fs}" text-anchor="middle" x="${s.w / 2}" y="${-60 - fs * .3}">${s.w}</text><text font-size="${fs}" text-anchor="middle" transform="translate(${-60 - fs * .3} ${s.h / 2}) rotate(-90)">${s.h}</text>`;
  return `<svg viewBox="${-p} ${-p} ${s.w + p * 1.3} ${s.h + p + fs * 2.4}" role="img" aria-label="Креслення, вигляд спереду">${o}</svg>`;
}
const dlg = $('#spec');
$('[data-spec]').addEventListener('click', () => {
  $('#draw').innerHTML = front2d();
  $('#cut tbody').innerHTML = M.cutlist(s).map((e, i) => `<tr><td>${i + 1}</td><td>${e.name}</td><td>${e.a} × ${e.b} × ${e.t}</td><td>${e.n}</td><td>${M.matName(s, e.mat)}</td></tr>`).join('');
  $('#sum').innerHTML = [['Габарити', `${s.w} × ${s.h} × ${s.d} мм`], ['Корпус', M.WOODS[s.body].name], ['Фасади', M.WOODS[s.front].name], ['Вага', pr.kg + ' кг'], ['Термін', days()], ['Вартість', nf(pr.total) + ' ₴']].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
  $('#sent').hidden = true; dlg.showModal(); dlg.scrollTop = 0;
});
$('#close').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$('#csv').addEventListener('click', () => {
  const rows = [['№', 'Деталь', 'Довжина, мм', 'Ширина, мм', 'Товщина, мм', 'Кількість', 'Матеріал'], ...M.cutlist(s).map((e, i) => [i + 1, e.name, e.a, e.b, e.t, e.n, M.matName(s, e.mat)])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.join(';')).join('\r\n')], { type: 'text/csv' })); a.download = `paz-rozkrii-${s.w}x${s.h}x${s.d}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
});
$('#print').addEventListener('click', () => print());
$('#send').addEventListener('click', () => { $('#sent').hidden = false; $('#sent').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
$('[data-link]').addEventListener('click', async e => {
  const b = e.currentTarget; history.replaceState(null, '', '#' + M.encode(s));
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Скопійовано'; } catch { b.textContent = 'Скопіюйте з адресного рядка'; }
  setTimeout(() => { b.textContent = 'Копіювати посилання'; }, 1800);
});
addEventListener('hashchange', () => { const n = M.decode(location.hash.slice(1)); if (n) { s = Object.assign(n, { fill: s.fill }); sel = null; apply(); scene?.view(s); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open && sel) pick(null); });

syncUI();
if (scene) { scene.setPad(innerWidth < 900 ? { t: 90, b: 60 } : { t: 130, b: 100 }); scene.build(s); scene.resize(); scene.view(s, { instant: true }); }
document.body.classList.add('ready');
window.paz = { scene, M, get state() { return s; } };
