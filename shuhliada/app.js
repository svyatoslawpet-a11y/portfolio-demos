import * as M from './model.js';
const $ = q => document.querySelector(q), nf = n => n.toLocaleString('uk-UA');
// Роботи: щоб додати нову, досить дописати рядок і покласти фото в img/
const W = [
  { img: 'garderob', t: 'Гардероб', f: 'Шафи', wall: 'sand', s: { w: 3000, h: 2500, d: 600, body: 'smoked', base: 'plinth', led: true, cols: [['rail','drawer'],['open','open','open','drawer'],['glass','drawer'],['rail','rail']] }, r: [1200, 3600], a: 'Темний відкритий гардероб зі штангами, шухлядами й підсвіткою' },
  { img: 'koridor', t: 'Передпокій', f: 'Шафи', wall: 'chalk', s: { w: 1800, h: 2200, d: 400, body: 'ash', front: 'pine', base: 'plinth', cols: [['open','door','door','drawer'],['rail'],['door','open','drawer','open']] }, r: [900, 2800], a: 'Передпокій із ясена із зеленими дверцятами' },
  { img: 'tumba', t: 'Тумба під телевізор', f: 'Тумби', wall: 'clay', s: { w: 2200, h: 560, d: 420, body: 'walnut', base: 'legs', cols: [['drawer'],['open','open'],['door']] }, r: [1000, 2800], a: 'Довга низька тумба з горіха біля жовтої стіни' },
  { img: 'kabinet', t: 'Книжкова шафа', f: 'Стелажі', wall: 'moss', s: { w: 2700, h: 2400, d: 360, body: 'walnut', base: 'plinth', led: true, cols: [['open','open','open','door'],['open','open','open','drawer'],['glass','glass','drawer'],['open','open','open','door']] }, r: [1000, 3600], a: 'Висока книжкова шафа з горіха з теплою підсвіткою' },
  { img: 'dytiacha', t: 'Комод у дитячу', f: 'Тумби', wall: 'clay', s: { w: 2000, h: 1300, d: 380, body: 'white', front: 'brick', base: 'legs', cols: [['open','drawer'],['door','open'],['open','drawer'],['open','door']] }, r: [1100, 2600], a: 'Білий комод із теракотовими фасадами' },
  { img: 'navisna', t: 'Навісна полиця', f: 'Стелажі', wall: 'ink', s: { w: 1600, h: 900, d: 300, body: 'oak', front: 'brick', base: 'wall', back: false, cols: [['open','door'],['door','open'],['open','open','open']] }, r: [800, 2400], a: 'Навісна дубова полиця з книжками на синій стіні' },
];
const state = (x, o = {}) => M.normalize({ back: true, led: false, ...structuredClone(x.s), wall: x.wall, ...o });
const round = n => Math.round(n / 500) * 500, mat = s => M.WOODS[s.body].name.toLowerCase() + (s.front !== s.body ? ' і ' + M.WOODS[s.front].name.toLowerCase() : '');
const btns = (host, list, on) => { host.innerHTML = list.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join(''); const set = k => host.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); host.onclick = e => { const b = e.target.closest('button'); if (b) { set(b.dataset.k); on(b.dataset.k); } }; set(list[0][0]); return set; };

$('#w').innerHTML = W.map(x => { const s = state(x); return `<article data-f="${x.f}"><img src="img/${x.img}.jpg" width="1200" height="900" loading="lazy" alt="${x.a}"><div><h3>${x.t}</h3><p>${s.w / 10} × ${s.h / 10} × ${s.d / 10} см, ${mat(s)}</p><p>${nf(round(M.price(s).total))} ₴</p></div></article>`; }).join('');
btns($('#f'), [['', 'Усі'], ...[...new Set(W.map(x => x.f))].map(f => [f, f])], k => document.querySelectorAll('#w article').forEach(a => { a.hidden = !!k && a.dataset.f !== k; }));

let cur = W[0], body = cur.s.body; const cw = $('#cw');
function calc() {
  const own = body === cur.s.body, s = state(cur, { w: +cw.value, body, front: own ? cur.s.front : body });
  // ширина секцій лишається звичною: додаємо або прибираємо секції разом із шириною
  const n = Math.max(1, Math.round(cur.s.cols.length * s.w / cur.s.w)); s.cols = Array.from({ length: n }, (_, i) => [...cur.s.cols[i % cur.s.cols.length]]); M.normalize(s);
  const p = M.price(s); $('#cwo').textContent = s.w / 10 + ' см'; cw.setAttribute('aria-valuetext', s.w / 10 + ' см');
  $('#cp').textContent = nf(round(p.total)) + ' ₴'; $('#cd').textContent = `${mat(s)}, виготовлення близько ${Math.ceil(p.days / 7)} тижнів`; $('#cl').href = '../paz/#' + M.encode(s);
  return `${cur.t}, ${s.w / 10} см завширшки, ${mat(s)}. Орієнтовно ${nf(round(p.total))} ₴.`;
}
const setMat = btns($('#cm'), ['smoked', 'oak', 'walnut', 'ash', 'white'].map(k => [k, M.WOODS[k].name]), k => { body = k; calc(); });
const pick = x => { cur = x; body = x.s.body; setMat(body); [cw.min, cw.max] = x.r; cw.value = x.s.w; const i = $('#ci'); i.src = `img/${x.img}.jpg`; i.alt = x.a; calc(); };
btns($('#ct'), W.map(x => [x.img, x.t]), k => pick(W.find(x => x.img === k))); cw.oninput = calc; pick(cur);
$('#cs').onclick = () => { $('#zm').value = calc(); $('#zamir').scrollIntoView(); $('#zn').focus({ preventScroll: true }); };

$('#z').onsubmit = e => {
  e.preventDefault(); const n = $('#zn'), t = $('#zt'), d = t.value.replace(/\D/g, ''), bn = !n.value.trim(), bt = !/^(38)?0\d{9}$/.test(d);
  n.setAttribute('aria-invalid', bn); t.setAttribute('aria-invalid', bt); $('#ze').textContent = bn ? 'Напишіть, як до вас звертатися.' : bt ? 'Перевірте телефон: потрібно 10 цифр, наприклад 0XX XXX XX XX.' : '';
  if (bn || bt) return (bn ? n : t).focus();
  const o = $('#zo'); o.textContent = `Так заявка прийшла б майстру в Telegram або на пошту:\n\nІм’я: ${n.value.trim()}\nТелефон: ${t.value.trim()}\nЗавдання: ${$('#zm').value.trim() || 'не вказано'}\n\nЦе демо, тому нічого не надіслано.`; e.target.hidden = true; o.hidden = false; o.focus();
};
