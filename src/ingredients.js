/* Realistic 3D ingredients: every item is real geometry with procedural PBR textures.
   Local convention: each ingredient sits with its base at y = 0 and is built facing +Y. */
import * as THREE from 'three';
import gsap from 'gsap';
import { TAU, pbr, tex, paint, fbm, heightField, normalFrom } from './pbr.js';

/* ---------- repeatable randomness + geometry helpers ---------- */
let seed = 1;
export const reseed = s => { seed = s; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
export const wob = (x, y, z) => Math.sin(x * 7.1 + y * 3.3) * .5 + Math.sin(z * 8.7 - x * 4.1) * .3 + Math.sin(y * 11.9 + z * 5.3) * .2;
export function put(g, geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }
/* smooth surface from f(u,v) -> [x,y,z,tu,tv] */
export function surface(nu, nv, f) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(p[3] ?? i / nu, p[4] ?? j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/* irregular lump */
export function lump(rx, ry, rz, amp, boxy = 1) {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position;
  const sq = v => Math.sign(v) * Math.pow(Math.abs(v), boxy);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + wob(x, y, z) * amp;
    p.setXYZ(i, sq(x) * rx * k, sq(y) * ry * k, sq(z) * rz * k);
  }
  g.computeVertexNormals();
  return g;
}

const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (stops, t) => { for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mixc(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])); return stops[stops.length - 1][1]; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/* =============================================================== MATERIALS */
/* bun skin: golden, glazed, mottled. kind 'top' = crown, 'heel' = bottom bun */
export function bunSkinMat(kind = 'top') {
  return once('bun' + kind, () => {
    const W = 512, H = 256;
    const hf = heightField(W, H, (u, v) => fbm(u, v, { p: 48, o: 3, s: 3 }) * .55 + fbm(u, v, { p: 6, o: 3, s: 4 }) * .45);
    const stops = kind === 'top'
      ? [[0, [236, 190, 118]], [.16, [222, 160, 86]], [.5, [196, 116, 38]], [1, [164, 82, 22]]]
      : [[0, [150, 84, 30]], [.25, [200, 128, 52]], [.7, [226, 170, 92]], [1, [238, 194, 120]]];
    const alb = paint(W, H, (u, v) => {
      const t = 1 - v, mot = fbm(u, v, { p: 6, o: 4, s: 9 }), grain = fbm(u, v, { p: 64, o: 2, s: 2 }) - .5;
      const c = shade(ramp(stops, t), .8 + .4 * mot);
      return [c[0] + grain * 22, c[1] + grain * 18, c[2] + grain * 10];
    });
    const nrm = normalFrom(hf, W, H, 16);
    return pbr({ map: tex(alb, { repeat: [2, 1] }), normal: tex(nrm, { srgb: false, repeat: [2, 1] }), rough: .44, cc: .32, ccr: .32, ns: .75 });
  });
}
/* the cut face of a bun: soft crumb with a toasted rim. uv is planar 0..1 */
export function bunCrumbMat() {
  return once('crumb', () => {
    const W = 256;
    const hf = heightField(W, W, (u, v) => fbm(u, v, { p: 28, o: 3, s: 11 }));
    const alb = paint(W, W, (u, v) => {
      const d = Math.hypot(u - .5, v - .5) * 2, n = fbm(u, v, { p: 40, o: 2, s: 5 }), pore = sstep(.42, .30, n);
      let c = mixc([244, 222, 176], [226, 184, 118], sstep(.55, .95, d));
      c = mixc(c, [196, 132, 62], sstep(.9, 1, d));
      c = shade(c, 1 - pore * .22 + (fbm(u, v, { p: 7, o: 3, s: 1 }) - .5) * .12);
      return c;
    });
    return pbr({ map: tex(alb, { clamp: true }), normal: tex(normalFrom(hf, W, W, 10), { srgb: false, clamp: true }), rough: .82, ns: .9 });
  });
}
/* patty: [side, top, bottom] materials */
export function pattyMats() {
  return once('patty', () => {
    const W = 512;
    const topH = heightField(W, W, (u, v) => {
      const d = Math.abs((((u + v) * 7) % 1 + 1) % 1 - .5), groove = d < .09 ? (1 - d / .09) : 0;
      return fbm(u, v, { p: 18, o: 5, s: 13 }) * .8 - groove * .35;
    });
    const top = paint(W, W, (u, v) => {
      const d = Math.abs((((u + v) * 7) % 1 + 1) % 1 - .5), mark = d < .1 ? Math.pow(1 - d / .1, .7) : 0;
      const n = fbm(u, v, { p: 14, o: 5, s: 21 }), fat = sstep(.64, .76, fbm(u, v, { p: 56, o: 2, s: 5 }));
      let c = mixc([62, 33, 18], [128, 76, 44], n);
      c = mixc(c, [214, 176, 132], fat * .55);
      c = mixc(c, [22, 11, 6], mark * .72);
      return c;
    });
    const sideH = heightField(W, 128, (u, v) => fbm(u, v, { p: 30, o: 4, s: 31 }));
    const side = paint(W, 128, (u, v) => {
      const n = fbm(u, v, { p: 30, o: 4, s: 31 }), fat = sstep(.66, .78, fbm(u, v, { p: 40, o: 2, s: 8 }));
      let c = mixc([40, 20, 11], [112, 62, 34], n); c = mixc(c, [200, 150, 104], fat * .4); return c;
    });
    const mk = (a, h, w, hh, rep) => pbr({ map: tex(a, { repeat: rep }), normal: tex(normalFrom(h, w, hh, 22), { srgb: false, repeat: rep }), rough: .6, cc: .2, ccr: .5, ns: 1.2 });
    const T = mk(top, topH, W, W, [1, 1]);
    return [mk(side, sideH, W, 128, [6, 1]), T, T];
  });
}
export function cheeseMat() {
  return once('cheese', () => {
    const W = 256, hf = heightField(W, W, (u, v) => fbm(u, v, { p: 5, o: 3, s: 7 }));
    const alb = paint(W, W, (u, v) => { const n = fbm(u, v, { p: 4, o: 3, s: 8 }); return [246 + 8 * n, 178 + 24 * n, 24 + 22 * n]; });
    return pbr({ map: tex(alb), normal: tex(normalFrom(hf, W, W, 5), { srgb: false }), rough: .36, cc: .75, ccr: .2, ns: .5 });
  });
}
/* melted mozzarella with browned blisters */
export function meltMat() {
  return once('melt', () => {
    const W = 256, hf = heightField(W, W, (u, v) => fbm(u, v, { p: 6, o: 3, s: 17 }));
    const alb = paint(W, W, (u, v) => {
      const n = fbm(u, v, { p: 6, o: 3, s: 17 }), b = sstep(.58, .7, fbm(u, v, { p: 5, o: 4, s: 3 }));
      return mixc([250, 226, 150], [190, 112, 34], b * .85).map(c => c * (.94 + .1 * n));
    });
    return pbr({ map: tex(alb), normal: tex(normalFrom(hf, W, W, 9), { srgb: false }), rough: .42, cc: .5, ccr: .3, ns: .8 });
  });
}
const sliceMats = P => {
  const W = 256, hf = heightField(W, W, (u, v) => { const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2, a = Math.atan2(y, x); return (r > .3 && r < .8 && Math.cos(a * P.lobes) > .2 ? -.4 : 0) + fbm(u, v, { p: 20, o: 2, s: 4 }) * .2; });
  const cap = paint(W, W, (u, v) => {
    const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2, a = Math.atan2(y, x);
    if (r > .985) return [...P.skin, 0];
    let c = P.flesh;
    if (r > .9) c = mixc(P.flesh, P.skin, sstep(.9, .96, r));
    else {
      if (r > .28 && r < .8 && Math.cos(a * P.lobes) > .2) c = P.gel;
      if (r < .2) c = mixc(P.core, P.flesh, sstep(.14, .22, r));
      if (r > .3 && r < .78 && Math.cos(a * P.lobes) > .4 && sstep(.74, .82, fbm(u, v, { p: 36, o: 1, s: 2 })) > .5) c = P.seed;
    }
    return shade(c, .92 + .16 * fbm(u, v, { p: 9, o: 3, s: 6 }));
  });
  return {
    cap: pbr({ map: tex(cap, { clamp: true }), normal: tex(normalFrom(hf, W, W, 14), { srgb: false, clamp: true }), rough: .3, cc: 1, ccr: .12, ns: .8, alphaTest: .4 }),
    side: pbr({ color: P.sideColor, rough: .28, cc: 1, ccr: .1 })
  };
};
export const tomatoMats = () => once('tomato', () => sliceMats({ lobes: 5, skin: [158, 18, 12], flesh: [218, 58, 40], gel: [238, 104, 70], core: [246, 218, 188], seed: [244, 228, 160], sideColor: 0xb3150f }));
export const cucumberMats = () => once('cuke', () => sliceMats({ lobes: 3, skin: [52, 98, 38], flesh: [196, 226, 156], gel: [216, 238, 180], core: [228, 242, 204], seed: [240, 246, 200], sideColor: 0x3a6a2a }));
export function lettuceMat() {
  return once('lettuce', () => {
    const W = 256;
    const veinAt = (u, v) => {
      const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2, a = Math.atan2(y, x), j = fbm(u, v, { p: 5, o: 2, s: 6 }) * .9;
      const f = (((a / TAU * 9 + j) % 1) + 1) % 1, dm = Math.min(f, 1 - f);
      return { r, vein: Math.max(0, 1 - dm * 16) * (1 - Math.min(1, r) * .75) * (r > .06 ? 1 : 0) };
    };
    const hf = heightField(W, W, (u, v) => veinAt(u, v).vein * .8 + fbm(u, v, { p: 14, o: 3, s: 2 }) * .5);
    const alb = paint(W, W, (u, v) => {
      const { r, vein } = veinAt(u, v), n = fbm(u, v, { p: 10, o: 3, s: 12 });
      let c = mixc([88, 150, 36], [166, 208, 78], Math.min(1, Math.pow(r, 1.4)));
      c = mixc(c, [218, 238, 156], vein * .7);
      return shade(c, .86 + .28 * n);
    });
    return pbr({ map: tex(alb, { clamp: true }), normal: tex(normalFrom(hf, W, W, 10), { srgb: false, clamp: true }), rough: .46, cc: .35, ccr: .35, ns: 1 });
  });
}
export const SAUCE = { cream: 0xe6a566, ketchup: 0xa30c07, mustard: 0xe3a900 };
export const sauceMat = c => once('sauce' + c, () => pbr({ color: c, rough: .2, cc: 1, ccr: .06, env: 1.25 }));
export const eggWhiteMat = () => once('ew', () => {
  const W = 256, alb = paint(W, W, (u, v) => {
    const d = Math.hypot(u - .5, v - .5) * 2, n = fbm(u, v, { p: 7, o: 3, s: 14 });
    let c = mixc([255, 250, 238], [250, 238, 214], sstep(.2, .8, d));
    c = mixc(c, [224, 166, 70], sstep(.86, .99, d) * (.6 + .4 * n));
    return c;
  });
  return pbr({ map: tex(alb, { clamp: true }), rough: .3, cc: .9, ccr: .1 });
});
export const yolkMat = () => once('yolk', () => pbr({ color: 0xff9a06, rough: .14, cc: 1, ccr: .03, env: 1.3 }));
const greenMat = () => once('jal', () => pbr({ color: 0x5f9220, rough: .3, cc: .7, ccr: .25 }));
const onionMat = () => once('onion', () => pbr({ color: 0xc276a8, rough: .35, cc: .8, ccr: .2 }));
const chilliRed = () => once('chr', () => pbr({ color: 0xc4180c, rough: .6 }));
const shredMat = () => once('shred', () => pbr({ color: 0xf8dd92, rough: .48, cc: .25, ccr: .4 }));

/* =============================================================== INGREDIENTS */
export function tomatoSlice(R = .76, h = .2, mats = tomatoMats()) {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(R, R, h, 56, 1), [mats.side, mats.cap, mats.cap], 0, h / 2, 0);
  return g;
}
export function cucumberSlice(R, h) { return tomatoSlice(R, h, cucumberMats()); }
/* wavy lettuce leaf. uv sampled from the middle of the vein texture */
export function leafPiece(L = .5) {
  const g = new THREE.Group();
  put(g, surface(28, 14, (u, v) => {
    const lx = (u - .5) * 2 * L, w = Math.pow(Math.sin(Math.PI * u), .75) * L * .62, lz = (v - .5) * 2 * w, e = Math.abs(v - .5) * 2;
    const ruffle = Math.sin(u * 15 + v * 4) * .05 * L * e;
    return [lx, e * e * L * .22 + ruffle + L * .02, lz, .5 + lx / L * .32, .5 + lz / L * .32];
  }), lettuceMat());
  return g;
}
export function jalapenoRing(R = .27) {
  const prof = [[.62, 0], [1, 0], [1.04, .35], [1, .7], [.62, .7], [.58, .35], [.62, 0]].map(([r, y]) => new THREE.Vector2(r * R, y * R * .3));
  return new THREE.Mesh(new THREE.LatheGeometry(prof, 28), greenMat());
}
export function onionRing(R = .3) {
  const g = new THREE.Group();
  [[1, .68], [.62, .46]].forEach(([k, inner]) => {
    const prof = [[inner, 0], [1, 0], [1.03, .3], [1, .6], [inner, .6]].map(([r, y]) => new THREE.Vector2(r * R * k, y * R * .22));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28), onionMat()));
  });
  return g;
}
export function chilliSlice(R = .1) {
  const prof = [[.5, 0], [1, 0], [1.05, .3], [1, .6], [.5, .6]].map(([r, y]) => new THREE.Vector2(r * R, y * R * .5));
  return new THREE.Mesh(new THREE.LatheGeometry(prof, 14), greenMat());
}
export function chilliFlake(s = .05) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(s * 1.5, s * .25, s), chilliRed());
  m.rotation.set(rnd(-.4, .4), rnd(0, TAU), rnd(-.4, .4));
  return m;
}
let shredGeos;
export function shred() {
  if (!shredGeos) {
    const save = seed; reseed(77);
    shredGeos = [0, 1, 2, 3].map(() => {
      const pts = []; let x = 0, y = 0, z = 0, a = rnd(0, TAU);
      for (let i = 0; i < 5; i++) { pts.push(new THREE.Vector3(x, y, z)); a += rnd(-.9, .9); x += Math.cos(a) * .08; z += Math.sin(a) * .08; y += rnd(-.012, .02); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .017, 6, false);
    });
    reseed(save);
  }
  return new THREE.Mesh(shredGeos[Math.floor(rnd(0, 4)) % 4], shredMat());
}
export function meltBlob(r) { return new THREE.Mesh(lump(r, r * .13, r * (.8 + rnd(0, .3)), .22), meltMat()); }
export function friedEgg(R = 1.4) {
  const g = new THREE.Group(), rad = a => R * (1 + .1 * Math.sin(3 * a + 1) + .07 * Math.sin(5 * a + 2) + .04 * Math.sin(8 * a));
  put(g, surface(72, 26, (u, v) => {
    const a = u * TAU, r = rad(a) * v, h = .012 + .075 * Math.pow(1 - v, 1.3) * (v < .96 ? 1 : 0) + .02 * Math.sin(v * 9 + a * 2) * (1 - v);
    return [Math.cos(a) * r, h, Math.sin(a) * r, .5 + Math.cos(a) * v * .5, .5 + Math.sin(a) * v * .5];
  }), eggWhiteMat());
  const y = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), yolkMat());
  y.scale.set(R * .3, R * .14, R * .3); y.position.set(R * .1, .04 + R * .035, R * .06); g.add(y);
  g.userData.yolk = y;
  return g;
}

/* =============================================================== SQUEEZE BOTTLE + POUR */
/* nozzle tip at the origin, body rising along +Y. About 2.7 units tall (burger radius is 1.4) */
export function makeBottle(color = 0xb80f09) {
  const g = new THREE.Group();
  const cap = [[.035, 0], [.07, .14], [.13, .46], [.2, .6], [.26, .62], [.26, .86], [.23, .88]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = [[.23, .86], [.25, 1.0], [.36, 1.14], [.42, 1.28], [.42, 2.5], [.37, 2.66], [.2, 2.74], [.001, 2.75]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(cap, 36), pbr({ color: 0xf4efe4, rough: .35, cc: .5, ccr: .3 })));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(body, 36), pbr({ color, rough: .22, cc: 1, ccr: .08, env: 1.2 })));
  const label = new THREE.Mesh(new THREE.CylinderGeometry(.425, .425, .7, 36, 1, true), pbr({ color: 0xf8f1e2, rough: .5 }));
  label.position.y = 1.85; g.add(label);
  return g;
}
/* zig-zag path over an ellipse (rx, rz) in the x/z plane */
export function zigzag(rx, rz, rows = 5, pts = 9, jit = .035) {
  const P = [];
  for (let r = 0; r < rows; r++) {
    const z = rows === 1 ? 0 : -rz + r / (rows - 1) * 2 * rz, w = rx * Math.sqrt(Math.max(.02, 1 - (z / rz) * (z / rz))) * .94, dir = r % 2 ? -1 : 1;
    for (let k = 0; k <= pts; k++) { const t = k / pts; P.push(new THREE.Vector3((dir > 0 ? -w + 2 * w * t : w - 2 * w * t) + rnd(-jit, jit) * rx, 0, z + rnd(-jit, jit) * rz)); }
  }
  return P;
}
/* Pours a ribbon of sauce from a squeeze bottle. The bottle flies in, tilts, traces the path while the
   ribbon grows behind its nozzle, then leaves. `parent` is a group whose local +Y is "up" off the food.
   Returns a gsap timeline. */
export function pourSauce(parent, { path, y = 0, colour = SAUCE.ketchup, s = 1, dur = 2.6, onDone } = {}) {
  const curve = new THREE.CatmullRomCurve3(path, false, 'catmullrom', .5);
  const rad = .06 * s, segs = 420, rs = 10;
  const geo = new THREE.TubeGeometry(curve, segs, rad, rs, false);
  geo.applyMatrix4(new THREE.Matrix4().makeScale(1, .62, 1));
  const total = geo.index.count; geo.setDrawRange(0, 0);
  const mat = sauceMat(colour), ribbon = new THREE.Group();
  const tube = new THREE.Mesh(geo, mat); ribbon.add(tube);
  ribbon.position.y = y + rad * .6; parent.add(ribbon);
  const bottle = makeBottle(colour === SAUCE.mustard ? 0xe0a000 : 0xb80f09), bg = new THREE.Group();
  bottle.scale.setScalar(s); bg.add(bottle); bg.rotation.z = -1.12; bg.visible = false; parent.add(bg);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(rad * .5, rad * .5, 1, 10), mat); stream.visible = false; parent.add(stream);
  const tipH = .34 * s, off = { k: 1 }, st = { p: 0 }, P = new THREE.Vector3(), surf = y + rad * .6;
  const place = p => {
    curve.getPointAt(Math.min(1, Math.max(0, p)), P);
    bg.position.set(P.x + 2.8 * s * off.k, surf + tipH + 1.8 * s * off.k, P.z);
    stream.scale.set(1, tipH, 1); stream.position.set(P.x, surf + tipH / 2, P.z);
  };
  place(0);
  const tl = gsap.timeline({
    onComplete: () => {
      geo.setDrawRange(0, total); parent.remove(bg); parent.remove(stream);
      const e = curve.getPointAt(1); const b = new THREE.Mesh(lump(rad * 2.1, rad * .9, rad * 2.1, .2), mat); b.position.set(e.x, 0, e.z); ribbon.add(b);
      if (onDone) onDone();
    }
  });
  tl.set(bg, { visible: true }, 0)
    .to(off, { k: 0, duration: .6, ease: 'power2.out', onUpdate: () => place(st.p) }, 0)
    .to(bg.rotation, { z: -1.0, duration: .6, ease: 'power2.out' }, 0)
    .add(() => { stream.visible = true; }, .55)
    .to(st, { p: 1, duration: dur, ease: 'none', onUpdate: () => { place(st.p); geo.setDrawRange(0, Math.floor(st.p * segs) * rs * 6); } }, .6)
    .add(() => { stream.visible = false; geo.setDrawRange(0, total); }, .6 + dur)
    .to(off, { k: 1, duration: .55, ease: 'power2.in', onUpdate: () => place(1) }, .7 + dur);
  return tl;
}
