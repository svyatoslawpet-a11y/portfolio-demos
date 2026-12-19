import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as M from './model.js';
import { woodCanvas, toTex, floorCanvas, plasterCanvas, windowCanvas, glowCanvas, rng } from './tex.js';

const mm = v => v / 1000;
export function createScene(host, { onPick, onFrame }) {
  const coarse = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 2 : 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 40);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;

  // кімната
  const plaster = toTex(plasterCanvas()); plaster.repeat.set(5, 2);
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster, roughness: .96, color: '#5b6d5c' });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), wallMat); wall.position.y = 4; wall.receiveShadow = true; scene.add(wall);
  const ft = toTex(floorCanvas()); ft.repeat.set(16, 8);
  const floorMat = new THREE.MeshStandardMaterial({ map: ft, roughness: .62, color: '#d8cfc4' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.z = 6; floor.receiveShadow = true; scene.add(floor);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(24, .09, .014), new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: .7 })); skirt.position.set(0, .045, .007); skirt.receiveShadow = true; scene.add(skirt);

  // світло
  const sun = new THREE.SpotLight('#ffe2b8', 0, 0, .36, .2, 0); sun.position.set(-5.2, 5.4, 7.5); sun.target.position.set(.1, 1.25, 0); sun.map = toTex(windowCanvas()); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; sun.shadow.camera.near = 3; sun.shadow.camera.far = 16; scene.add(sun, sun.target);
  const key = new THREE.DirectionalLight('#fff4e6', 1); key.position.set(-2.6, 5.2, 5); key.target.position.set(0, 1, 0); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -.0005; key.shadow.normalBias = .015; Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 1, far: 13 }); scene.add(key, key.target);

  // матеріали
  const cache = {};
  function material(id) {
    if (cache[id]) return cache[id];
    const w = M.WOODS[id];
    const m = new THREE.MeshStandardMaterial({ roughness: w.wood ? .58 : .72, envMapIntensity: .8 });
    if (w.wood) { const c = woodCanvas(w.wood); m.map = toTex(c); m.bumpMap = m.map; m.bumpScale = .6; w.canvas = c; } else m.color.set(w.flat);
    return cache[id] = m;
  }
  const box = new THREE.MeshStandardMaterial({ color: '#d9c19a', roughness: .7 }), metal = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .42, metalness: .75 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#b9c4c0', roughness: .06, transparent: true, opacity: .2, envMapIntensity: 2.2, depthWrite: false });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#ffe0ad', toneMapped: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb765', map: toTex(glowCanvas()), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const ghost = new THREE.MeshBasicMaterial({ visible: false }), accent = new THREE.MeshBasicMaterial({ color: '#ffd84a', toneMapped: false });
  const propMats = ['#b5482e', '#e8dfcc', '#2e4a5c', '#d9a441', '#566b4e', '#8d8a83', '#1f2326', '#cfc3ae', '#7c3f46'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 }));

  const root = new THREE.Group(); scene.add(root); root.position.z = .006;
  let inside = [], nodes = [], hits = [], state = null, sel = null, frame = null;
  const anim = { explode: 0, all: 0, led: 0, eve: 0, cell: {} }, goal = { explode: 0, all: 0, led: 0, eve: 0, cell: {} };

  function slab([x, y, z], id) { // бруски з фаскою та волокном уздовж довшого боку
    const s = [mm(x), mm(y), mm(z)], g = new RoundedBoxGeometry(...s, 1, Math.min(.0014, ...s.map(v => v * .3)));
    const long = s.indexOf(Math.max(...s)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, r = rng(id * 7919 + 13), ou = r(), ov = r();
    const P = new THREE.Vector3(), N = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); const a = [Math.abs(N.x), Math.abs(N.y), Math.abs(N.z)], ax = a.indexOf(Math.max(...a)), q = P.toArray();
      const rest = [0, 1, 2].filter(k => k !== ax);
      if (ax === long) uv.setXY(i, q[rest[0]] / .5 + ou, q[rest[1]] / 6 + ov);
      else uv.setXY(i, q[rest.find(k => k !== long)] / .5 + ou, q[long] / 1.3 + ov);
    }
    return g;
  }
  const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  const simple = (x, y, z, m, cast) => mesh(new THREE.BoxGeometry(x, y, z), m, cast);

  function handle(p, node) {
    const [w, h, t] = p.s.map(mm);
    if (p.drawer !== undefined) { const b = simple(Math.min(.22, w * .45), .01, .02, metal); b.position.set(0, h / 2 - Math.min(.045, h * .25), t / 2 + .01); node.add(b); return; }
    const len = Math.min(.26, h * .45), b = simple(.01, len, .02, metal); b.position.set(-p.hinge * (w / 2 - .035), h > 1.1 ? 0 : 0, t / 2 + .01); node.add(b);
  }
  const shirt = (() => { const s = new THREE.Shape(); s.moveTo(-.05, 0); s.lineTo(-.2, -.07); s.lineTo(-.27, -.3); s.lineTo(-.2, -.33); s.lineTo(-.165, -.2); s.lineTo(-.17, -.68); s.lineTo(.17, -.68); s.lineTo(.165, -.2); s.lineTo(.2, -.33); s.lineTo(.27, -.3); s.lineTo(.2, -.07); s.lineTo(.05, 0); s.quadraticCurveTo(0, -.05, -.05, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelSize: .008, bevelThickness: .01, bevelSegments: 2, curveSegments: 4 }); g.rotateY(Math.PI / 2); return g; })();

  function props(c, g) {
    const r = rng(c.i * 97 + c.j * 31 + 5), W = mm(c.w), H = mm(c.h), D = mm(c.d), pick = () => propMats[r() * propMats.length | 0], fl = -H / 2;
    if (c.type === 'rail') {
      const rod = mesh(new THREE.CylinderGeometry(.0125, .0125, W, 16), metal); rod.rotation.z = Math.PI / 2; rod.position.set(0, H / 2 - .07, D / 2); g.add(rod);
      if (!state.fill) return; const n = Math.min(9, Math.floor(W / .085)), k = Math.min(1, (H - .14) / .78, (D - .03) / .56);
      for (let i = 0; i < n; i++) { if (r() < .14) continue; const x = -W / 2 + .07 + i * (W - .14) / Math.max(1, n - 1); const s = mesh(shirt, pick()); s.scale.set(1, k * (.92 + r() * .3 > 1.1 ? 1 : .95), k); s.position.set(x, H / 2 - .115, D / 2); s.rotation.y = (r() - .5) * .16; g.add(s); const hk = mesh(new THREE.TorusGeometry(.016, .002, 6, 12), metal); hk.rotation.y = Math.PI / 2; hk.position.set(x, H / 2 - .085, D / 2); g.add(hk); }
      return;
    }
    if (!state.fill || (c.type !== 'open' && c.type !== 'glass')) return;
    const kind = r();
    if (kind < .62 && H > .16) { // книжки
      let x = -W / 2 + .012; const end = x + W * (.42 + r() * .45), right = r() < .4, hmax = Math.min(H - .03, .3), items = [];
      while (x < end) { const t = .014 + r() * .03; if (x + t > W / 2 - .01) break; const h = hmax * (.68 + r() * .3), d = Math.min(D - .05, .14 + r() * .07), b = simple(t - .001, h, d, pick()); b.position.set(x + t / 2, fl + h / 2, D - .05 - d / 2); items.push(b); x += t; }
      items.forEach(b => { if (right) b.position.x *= -1; g.add(b); });
      const free = W - (x + W / 2); if (free > .16) vase(right ? -(x + free / 2) : x + free / 2, r, Math.min(.2, H * .6), Math.min(free * .34, .07));
    } else if (kind < .82) { const n = W > .5 ? 2 : 1; for (let i = 0; i < n; i++) vase((i - (n - 1) / 2) * W * .42 + (r() - .5) * .05, r, Math.min(.28, H * (.45 + r() * .25)), Math.min(.085, W * .16)); }
    else { const n = 2 + (r() * 3 | 0); let y = fl; const bw = Math.min(.3, W * .6), ox = (r() - .5) * (W - bw) * .6; for (let i = 0; i < n; i++) { const t = .022 + r() * .022; if (y + t > H / 2 - .03) break; const b = simple(bw * (.8 + r() * .2), t, Math.min(D - .06, .2), pick()); b.position.set(ox + (r() - .5) * .02, y + t / 2, D - .06 - Math.min(D - .06, .2) / 2); b.rotation.y = (r() - .5) * .1; g.add(b); y += t; } }
    function vase(x, r, h, rad) {
      const pts = [], b = .45 + r() * .4; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(rad * (.5 + Math.sin(Math.PI * Math.pow(t, b)) * .5) * (t > .86 ? .8 + (t - .86) : 1), t * h)); }
      const m = mesh(new THREE.LatheGeometry(pts, 28), pick()); m.material.side = THREE.DoubleSide; m.position.set(x, fl, D * .56); g.add(m);
    }
  }

  function clear() { root.traverse(o => { if (o.geometry && o.geometry !== shirt) o.geometry.dispose(); }); root.clear(); inside = []; nodes = []; hits = []; frame = null; }
  function build(s) {
    state = s; clear(); const B = material(s.body), F = material(s.front); let id = 0;
    for (const p of M.parts(s)) {
      const m = { body: B, front: F, glass, box }[p.mat], o = mesh(slab(p.s, ++id), m, p.mat !== 'glass'), g = new THREE.Group(), pivot = new THREE.Group();
      const [x, y, z] = p.p.map(mm), hx = p.hinge ? p.hinge * mm(p.s[0]) / 2 : 0, hz = p.hinge ? mm(p.s[2]) / 2 : 0;
      g.position.set(x, y, z); pivot.position.set(hx, 0, hz); o.position.set(-hx, 0, -hz); pivot.add(o); g.add(pivot); root.add(g);
      if (p.front && p.mat !== 'glass') handle(p, o); else if (p.mat === 'glass') { const k = simple(.012, .05, .016, metal); k.position.set(-p.hinge * (mm(p.s[0]) / 2 - .02), 0, .01); o.add(k); }
      nodes.push({ g, pivot, p, base: [x, y, z] });
    }
    if (s.base === 'legs') for (const x of M.legsX(s)) for (const z of [60, s.d - 60]) { const l = mesh(new THREE.CylinderGeometry(.015, .01, .13, 20), metal); l.position.set(mm(x), .065, mm(z)); root.add(l); }
    for (const c of M.cells(s)) {
      const g = new THREE.Group(); g.position.set(mm(c.x), mm(c.y), 0); root.add(g); props(c, g); inside.push(g);
      const h = new THREE.Mesh(new THREE.BoxGeometry(mm(c.w), mm(c.h), mm(c.d)), ghost); h.position.set(mm(c.x), mm(c.y), mm(c.d) / 2); h.userData = c; root.add(h); hits.push(h);
      if (s.led && c.type !== 'door' && c.type !== 'drawer') {
        const W = mm(c.w), H = mm(c.h), D = mm(c.d), st = simple(W - .04, .005, .01, ledMat, false); st.position.set(0, H / 2 - .003, D - .045); st.receiveShadow = false; g.add(st);
        const bk = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glowMat); bk.position.z = .006; g.add(bk);
        for (const q of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glowMat); sd.rotation.y = -q * Math.PI / 2; sd.position.set(q * (W / 2 - .0015), 0, D / 2); g.add(sd); }
      }
    }
    wallMat.color.set(M.WALLS[s.wall][1]); goal.led = s.led ? 1 : 0;
    select(sel); pose(); wake();
  }
  function select(c) {
    sel = c && hits.some(h => h.userData.i === c.i && h.userData.j === c.j) ? { i: c.i, j: c.j } : null;
    if (frame) { root.remove(frame); frame.traverse(o => o.geometry?.dispose()); frame = null; }
    goal.cell = {}; if (!sel) return wake();
    const u = hits.find(h => h.userData.i === sel.i && h.userData.j === sel.j).userData; goal.cell[sel.i + '-' + sel.j] = 1;
    const W = mm(u.w), H = mm(u.h), t = .006; frame = new THREE.Group(); frame.position.set(mm(u.x), mm(u.y), mm(u.d) + .004);
    for (const [w, h, x, y] of [[W + t, t, 0, H / 2], [W + t, t, 0, -H / 2], [t, H, -W / 2, 0], [t, H, W / 2, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .003), accent); b.position.set(x, y, 0); frame.add(b); }
    root.add(frame); wake();
  }

  function pose() {
    const e = anim.explode, k = e * (.32 + Math.max(state.w, state.h) / 6500), cy = mm(M.liftH(state) + state.h / 2);
    for (const n of nodes) {
      const [x, y, z] = n.base, v = n.p.ex || [0, 0, 0];
      n.g.position.set(x + v[0] * k * .9, y + v[1] * k * .55, z + v[2] * k * .62);
      if (n.p.cell) { const o = Math.max(anim.all, anim.cell[n.p.cell] || 0); if (n.p.hinge) n.pivot.rotation.y = n.p.hinge * o * 1.75; else n.pivot.position.z = o * mm(state.d) * (.62 - n.p.drawer * .17 > .12 ? .62 - n.p.drawer * .17 : .12); }
    }
    const v = anim.eve; sun.intensity = 4.6 * (1 - v); key.intensity = 1.35 * (1 - v) + .5 * v; key.color.set('#fff4e6').lerp(new THREE.Color('#8fb0e6'), v);
    scene.environmentIntensity = .5 * (1 - v) + .24 * v; glowMat.opacity = anim.led * (.16 + v * .7); if (frame) frame.visible = e < .02; for (const g of inside) g.visible = e < .12;
  }

  // камера
  const ctl = new OrbitControls(camera, renderer.domElement); ctl.enableDamping = !calm; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.minAzimuthAngle = -1.15; ctl.maxAzimuthAngle = 1.15; ctl.minPolarAngle = .75; ctl.maxPolarAngle = 1.56; ctl.rotateSpeed = .7;
  ctl.addEventListener('change', () => wake());
  let fly = null, pad = { l: 0, t: 0, b: 0 };
  function fitDist(s) { const ex = 1 + goal.explode * .42, v = Math.tan(camera.fov * Math.PI / 360), ow = host.clientWidth, oh = host.clientHeight, fh = Math.max(.35, (oh - pad.t - pad.b) / oh), top = mm(s.h + M.liftH(s)); return Math.max(top * .56 * ex / v / fh, mm(s.w) * .6 * ex / (v * camera.aspect)) + mm(s.d) * 1.1; }
  function view(s, { instant, az = .42, pol = 1.43 } = {}) {
    const r = fitDist(s), t = new THREE.Vector3(0, mm(s.h + M.liftH(s)) * .5, mm(s.d) / 2); ctl.minDistance = 1; ctl.maxDistance = Math.max(9.5, r * 1.25);
    const p = new THREE.Vector3().setFromSphericalCoords(r, pol, az).add(t);
    if (instant || calm) { camera.position.copy(p); ctl.target.copy(t); ctl.update(); fly = null; wake(); } else { fly = { p, t }; wake(); }
  }
  ctl.addEventListener('start', () => { fly = null; });

  // рендер лише тоді, коли щось змінюється
  let composer = null, ao = null;
  if (!coarse) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: .22, distanceExponent: 1.6, thickness: .6, scale: 1.15, samples: 16 }); ao.updatePdMaterial({ rings: 2, samples: 12, radius: 5 }); ao.blendIntensity = .85; composer.addPass(ao); composer.addPass(new OutputPass()); }
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); wake(); }
  new ResizeObserver(() => { resize(); if (state) view(state, { instant: true, ...angles() }); }).observe(host);
  const angles = () => ({ az: ctl.getAzimuthalAngle() || .42, pol: ctl.getPolarAngle() || 1.43 });
  let raf = 0, last = 0, busy = 2; function wake() { busy = 2; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  const step = (o, g, k, a) => { const d = (g || 0) - (o[k] || 0); if (Math.abs(d) < .002) { o[k] = g || 0; return false; } o[k] = (o[k] || 0) + d * a; return true; };
  function tick(now) {
    const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; const a = calm ? 1 : 1 - Math.exp(-dt * 7.5); let moving = false;
    for (const k of ['explode', 'all', 'led', 'eve']) moving = step(anim, goal[k], k, a) || moving;
    for (const k of new Set([...Object.keys(anim.cell), ...Object.keys(goal.cell)])) moving = step(anim.cell, goal.cell[k], k, a) || moving;
    if (fly) { const b = calm ? 1 : 1 - Math.exp(-dt * 4.2); camera.position.lerp(fly.p, b); ctl.target.lerp(fly.t, b); if (camera.position.distanceTo(fly.p) < .004) fly = null; moving = true; }
    if (state) pose(); ctl.update(); composer ? composer.render() : renderer.render(scene, camera); onFrame?.();
    if (moving) busy = 2; raf = --busy > 0 ? requestAnimationFrame(tick) : 0;
  }

  // вибір комірки: клік, а не перетягування
  const ray = new THREE.Raycaster(); let down = null; const el = renderer.domElement;
  const at = e => { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera); return ray.intersectObjects(hits)[0]?.object.userData; };
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && goal.explode < .5) onPick(at(e) || null); down = null; });
  if (!coarse) el.addEventListener('pointermove', e => { if (!e.buttons) el.style.cursor = goal.explode < .5 && at(e) ? 'pointer' : 'grab'; });

  const V = new THREE.Vector3();
  return {
    build, select, view, wake, resize, material, goal, setPad(p) { pad = p; },
    project(x, y, z) { V.set(mm(x), mm(y), mm(z)).project(camera); return [(V.x + 1) / 2 * host.clientWidth, (1 - V.y) / 2 * host.clientHeight]; },
    shot() { composer ? composer.render() : renderer.render(scene, camera); return el.toDataURL('image/jpeg', .9); },
    info: () => renderer.info.render,
  };
}
