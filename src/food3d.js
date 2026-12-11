/* Realistic 3D models of the menu. Real geometry + physically based materials + studio lighting.
   Every dish has userData.rig.set({size, spice, ex}, opts): extras are added as real 3D objects with animation
   (sauce is poured from a squeeze bottle, cheese rains down, an egg is dropped, salad tumbles, chilli is sprinkled). */
import * as THREE from 'three';
import gsap from 'gsap';
import { TAU, pbr, tex, cv, normalFrom } from './pbr.js';
import {
  rnd, reseed, wob, put, surface, lump, SAUCE, sauceMat, bunSkinMat, bunCrumbMat, pattyMats, cheeseMat, lettuceMat,
  tomatoSlice, jalapenoRing, friedEgg, zigzag, pourSauce
} from './ingredients.js';
import { Extras } from './extras.js';

/* ---------- photo-textured PBR material (used by pizza, fries, wrap, garlic bread) ---------- */
const loader = new THREE.TextureLoader();
function lumaNormal(img, canvas, k) {
  const n = 256, c = cv(n), x = c.getContext('2d'); x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, hf = new Float32Array(n * n), b = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) hf[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { /* light blur so JPEG noise does not become bumps */
    let s = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += hf[((j + dj + n) % n) * n + (i + di + n) % n];
    b[j * n + i] = s / 9;
  }
  canvas.getContext('2d').drawImage(normalFrom(b, n, n, k), 0, 0);
}
function mat(name, { tint = 0xffffff, gloss = .08, rep = [1, 1], clamp = false, bump = 7 } = {}) {
  const rough = Math.min(.9, Math.max(.22, .9 - gloss * 1.6)), cc = gloss > .25 ? gloss * .6 : 0;
  if (!name) return pbr({ color: tint, rough, cc, ccr: .3 });
  const nc = cv(256), nx = nc.getContext('2d'); nx.fillStyle = 'rgb(128,128,255)'; nx.fillRect(0, 0, 256, 256);
  const nt = tex(nc, { srgb: false }), wrap = clamp ? THREE.ClampToEdgeWrapping : THREE.MirroredRepeatWrapping;
  const t = loader.load('/textures/' + name + '.jpg', tt => { lumaNormal(tt.image, nc, bump); nt.needsUpdate = true; });
  [t, nt].forEach(q => { q.wrapS = q.wrapT = wrap; q.repeat.set(rep[0], rep[1]); });
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return pbr({ map: t, normal: nt, color: tint, rough, cc, ccr: .35, ns: .8 });
}

/* ---------- pizza ---------- */
const PEPS = [[205,602],[312,598],[137,652],[290,658],[388,643],[115,722],[209,690],[345,715],[437,697],[227,754],[154,800],[338,771],[432,762],[261,836],[374,841]]
  .map(([x, y]) => [(x - 273) / 262, (y - 747) / 198, .16]);
const LEAVES = [[1148,232,.2,-.35],[1240,160,.14,1.05],[1348,143,.15,-.6],[1412,207,.13,-.05],[1395,262,.15,.2],[1320,312,.23,.45],[1183,325,.17,-.55]]
  .map(([x, y, r, a]) => [(x - 1263) / 258, (y - 252) / 203, r, a]);
function pizza(name) {
  reseed(11);
  const g = new THREE.Group(), R = 1.75, discs = name === 'pepperoni' ? PEPS : [];
  const uvAt = (x, z) => [.5 + x * .49, .5 - z * .49];
  const height = (r, a) => {
    const x = r * Math.cos(a), z = r * Math.sin(a);
    if (r > .83) { const t = (r - .83) / .17; return .08 + Math.sin(Math.min(1, t * .92 + .06) * Math.PI) * (.17 + .035 * wob(x * 2, z * 2, a)); }
    let h = .09 + .018 * wob(x * 3, z * 3, 0);
    for (const [px, pz, pr] of discs) { const d = Math.hypot(x - px, z - pz) / pr; if (d < 1) h += .045 * Math.min(1, (1 - d) * 5) + .02 * (d > .7 ? 1 : 0); }
    return h;
  };
  put(g, surface(220, 110, (u, v) => { const a = u * TAU, r = v, x = r * Math.cos(a), z = r * Math.sin(a); return [x * R, height(r, a), z * R, ...uvAt(x, z)]; }), mat(name, { gloss: .16, bump: 10 }));
  put(g, surface(180, 6, (u, v) => { const a = u * TAU, r = 1 - .09 * v * v; return [Math.cos(a) * R * r, height(1, a) - v * .2, Math.sin(a) * R * r, u * 10, v]; }), mat('crust', { tint: 0xe8c9a0, bump: 12 }));
  put(g, surface(180, 2, (u, v) => { const a = u * TAU, r = .91 * R * (1 - v); return [Math.cos(a) * r, height(1, a) - .2, Math.sin(a) * r, r * Math.cos(a), r * Math.sin(a)]; }), mat('crust', { tint: 0xb98a58 }));
  if (name === 'margherita') for (const [x, z, r, ang] of LEAVES) {
    const c = Math.cos(ang), s = Math.sin(ang);
    put(g, surface(20, 10, (u, v) => {
      const lx = (u - .5) * 2 * r * 1.05, w = Math.pow(Math.sin(Math.PI * u), .8) * r * .52, lz = (v - .5) * 2 * w;
      const wx = x + lx * c - lz * s, wz = z + lx * s + lz * c;
      const cup = Math.abs(v - .5) * .13 + Math.pow(Math.abs(u - .5), 2) * .16;
      return [wx * R, .135 + cup * (r * 4), wz * R, ...uvAt(wx, wz)];
    }), mat(name, { gloss: .3, bump: 10 }));
  }
  const ex = new Extras(g, { pos: new THREE.Vector3(0, .19, 0), up: new THREE.Vector3(0, 1, 0), rx: 1.2, rz: 1.2 });
  g.userData.rig = { set: (st, o) => ex.set(st.ex, st.spice, o) };
  g.rotation.x = .72;
  return g;
}

/* ---------- fries ---------- */
function fries() {
  reseed(5);
  const g = new THREE.Group();
  const ring = (a, v) => {
    const w = .72 + .34 * v, d = .34 + .2 * v, c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), .45) * w, z = Math.sign(s) * Math.pow(Math.abs(s), .6) * d;
    const rim = s > 0 ? .42 - .55 * s * Math.max(0, 1 - Math.pow(x / w, 2)) : .55;
    return [x, -1.35 + v * (1.35 + rim), z];
  };
  put(g, surface(120, 24, (u, v) => [...ring(u * TAU, v), u * 2, v]), mat('carton', { gloss: .2 }));
  put(g, surface(40, 2, (u, v) => { const p = ring(u * TAU, 0); return [p[0] * (1 - v), p[1], p[2] * (1 - v)]; }), mat('carton', { tint: 0x992222 }));
  const tones = [0xfffbe0, 0xfff6cc, 0xffefb8, 0xffffee];
  for (let i = 0; i < 62; i++) {
    const bx = rnd(-.82, .82), bz = rnd(-.34, .34), len = rnd(1.4, 2.25) - Math.abs(bx) * .25, th = rnd(.078, .1);
    const geo = new THREE.BoxGeometry(th * 2, len, th * 1.8, 3, 12, 3), p = geo.attributes.position, bend = rnd(-.09, .09);
    for (let k = 0; k < p.count; k++) {
      let x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const e = Math.max(Math.abs(x) / th, Math.abs(z) / (th * .9));
      if (Math.abs(x) > th * .9 && Math.abs(z) > th * .8) { x *= .82; z *= .82; }
      x += bend * Math.pow(y / len * 2, 2) + (e > .5 ? .006 * wob(y * 3, x * 9, i) : 0);
      p.setXYZ(k, x, y, z);
    }
    geo.computeVertexNormals();
    const f = put(g, geo, mat('fry', { tint: tones[i % 4], gloss: .18, rep: [1, 1.6], bump: 12 }), bx, -.9 + len / 2 + rnd(-.1, .18), bz);
    f.rotation.set(bz * rnd(.5, 1), rnd(-.5, .5), -bx * rnd(.35, .6) + rnd(-.14, .14));
  }
  const ex = new Extras(g, { pos: new THREE.Vector3(0, 1.0, 0), up: new THREE.Vector3(0, 1, 0), rx: .66, rz: .27 });
  g.userData.rig = { set: (st, o) => ex.set(st.ex, st.spice, o) };
  g.rotation.x = .12;
  return g;
}

/* ---------- garlic bread ---------- */
const SLICE = [[558,716],[566,694],[590,680],[622,683],[652,702],[690,742],[722,796],[746,850],[754,905],[748,944],[726,961],[696,955],[660,924],[616,868],[582,810],[560,762]];
function garlicBread() {
  reseed(3);
  const g = new THREE.Group();
  const pts = SLICE.map(([x, y]) => new THREE.Vector2((x - 656) / 135, (821 - y) / 135));
  const shape = new THREE.Shape(); shape.moveTo(pts[0].x, pts[0].y); shape.splineThru(pts.slice(1).concat(pts[0]));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .24, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 48 });
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (const grp of geo.groups) for (let i = grp.start; i < grp.start + grp.count; i++) {
    if (grp.materialIndex === 0) { /* the two cut faces show the photographed slice */
      const px = 656 + p.getX(i) * 135, py = 821 - p.getY(i) * 135;
      uv.setXY(i, (px - 556) / 200, 1 - (py - 678) / 286);
    } else uv.setXY(i, uv.getX(i), uv.getY(i) * 3);
  }
  const face = mat('garlicface', { gloss: .2, clamp: true, bump: 9 });
  const side = mat('gcrust', { tint: 0xf0c898, gloss: .12, bump: 10 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(geo, [face, side]);
    s.position.set((i - 2) * .55, (i - 2) * .17, (2 - i) * .36);
    s.rotation.set(-.2, rnd(-.05, .05), rnd(-.04, .04));
    g.add(s);
  }
  const ex = new Extras(g, { pos: new THREE.Vector3(-1.1, -.27, 1.03), up: new THREE.Vector3(0, .2, .98), rx: .38, rz: .62 });
  g.userData.rig = { set: (st, o) => ex.set(st.ex, st.spice, o) };
  g.rotation.set(.34, .34, 0);
  g.scale.setScalar(.86);
  return g;
}

/* ---------- chicken wrap ---------- */
function wrap() {
  reseed(9);
  const g = new THREE.Group(), body = new THREE.Group();
  const rad = u => .72 * (u < .22 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / .22, 2))) * .84 : .84 + .16 * (u - .22) / .78);
  put(body, surface(90, 72, (u, v) => {
    const a = v * TAU, r = rad(u) * (1 + .018 * wob(u * 2, Math.sin(a), Math.cos(a)));
    const mouth = Math.pow(u, 8) * (.34 * Math.cos(a - .6));
    return [-1.7 + u * 2.7 + mouth, Math.sin(a) * r, Math.cos(a) * r, u * 1.6, v * 2];
  }), mat('tortilla', { gloss: .1, bump: 10 }));
  put(body, surface(50, 40, (u, v) => { /* the folded flap */
    const a = .3 + v * 2.5 + u * .5, r = rad(.25 + u * .6) * 1.04;
    return [-1.7 + (.25 + u * .6) * 2.7 - v * .25, Math.sin(a) * r, Math.cos(a) * r, u + .3, v];
  }), mat('tortilla', { tint: 0xfff1dd, bump: 10 }));
  put(body, new THREE.CircleGeometry(.66, 48), mat('lettuce', { tint: 0x667733 }), .85).rotation.y = Math.PI / 2;
  for (let i = 0; i < 11; i++) { /* lettuce ruffles round the opening */
    const a = i / 11 * TAU, w = rnd(.28, .4);
    const l = put(body, surface(14, 14, (u, v) => [(u - .5) * w * 2, v * .5 + .05 * Math.sin(u * 16 + i) * v, .09 * Math.sin(u * 11 + i * 2) * v + v * v * .16, .5 + (u - .5) * .6, .5 + v * .3]), lettuceMat(), .82, Math.sin(a) * .3, Math.cos(a) * .3);
    const dir = new THREE.Vector3(.8, Math.sin(a), Math.cos(a)).normalize();
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
  const chickenM = mat('chicken', { gloss: .24, bump: 12 });
  for (const [x, y, z, s] of [[1.14,-.24,.2,.27],[1.2,.14,.16,.25],[1.1,-.2,-.24,.25],[1.04,.26,-.2,.23],[1.34,-.04,-.04,.23]]) {
    const c = put(body, lump(s * 1.15, s * .78, s * .85, .11, .55), chickenM, x, y, z);
    c.rotation.set(rnd(-.6, .6), rnd(-.6, .6), rnd(-.5, .5));
  }
  for (const [x, y, z] of [[1.02,.46,.12],[1.14,-.02,.46],[1.02,.12,-.48]]) {
    const t = tomatoSlice(.27, .15); t.position.set(x, y, z); t.rotation.set(rnd(.6, 1.4), rnd(0, 3), rnd(-.6, .6)); body.add(t);
  }
  const sauce = sauceMat(0xf1ddb4);
  for (const [x, y, z, s] of [[1.36,.16,.1,.14],[1.43,.02,.17,.11],[1.42,-.14,.24,.1],[1.28,.26,-.06,.09]]) put(body, lump(s, s * .7, s * .8, .18), sauce, x, y, z);
  const ex = new Extras(body, { pos: new THREE.Vector3(1.5, 0, 0), up: new THREE.Vector3(1, 0, 0), rx: .42, rz: .42 });
  g.userData.rig = { set: (st, o) => ex.set(st.ex, st.spice, o) };
  body.position.x = .1;
  g.add(body);
  g.rotation.set(.16, -2.2, .14);
  g.userData.sway = .8; /* swings rather than spins, so the filling stays in view */
  g.scale.setScalar(1.12);
  return g;
}

/* ---------- burger ---------- */
function bunDome() {
  return u => { /* u 0 = base, 1 = crown */
    if (u < .12) return [1.3 + .16 * Math.sin(u / .12 * Math.PI / 2), u / .12 * .13];
    const t = (u - .12) / .88 * Math.PI / 2;
    return [1.46 * Math.pow(Math.cos(t), .72), .13 + .92 * Math.sin(t)];
  };
}
const disc = (R, y, flip) => surface(110, 3, (u, v) => { const a = u * TAU, r = R * (1 - v); return [Math.cos(a) * r, y, Math.sin(a) * r, .5 + Math.cos(a) * (1 - v) * .5, .5 + (flip ? -1 : 1) * Math.sin(a) * (1 - v) * .5]; });
function topBun() {
  const g = new THREE.Group(), prof = bunDome();
  put(g, surface(120, 56, (u, v) => { const a = u * TAU, [r, y] = prof(v), k = 1 + .016 * wob(Math.cos(a) * 2, y * 3, Math.sin(a) * 2); return [Math.cos(a) * r * k, y, Math.sin(a) * r * k, u, v]; }), bunSkinMat('top'));
  put(g, disc(1.3, 0), bunCrumbMat());
  const seedGeo = new THREE.SphereGeometry(1, 10, 8), seedMat = pbr({ color: 0xf1ddb0, rough: .45, cc: .3, ccr: .4 }), n = 150;
  for (let i = 0; i < n; i++) { /* sesame, evenly scattered on the crown */
    const a = i * 2.39996, v = .98 - Math.sqrt((i + .5) / n) * .66 + rnd(-.015, .015), [r, y] = prof(v), [r2, y2] = prof(Math.min(1, v + .01));
    const s = put(g, seedGeo, seedMat, Math.cos(a) * r, y, Math.sin(a) * r);
    const slope = new THREE.Vector3((r2 - r) * Math.cos(a), y2 - y, (r2 - r) * Math.sin(a)).normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), normal = new THREE.Vector3().crossVectors(slope, side).normalize();
    if (normal.y < 0) normal.negate();
    s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(normal, slope), normal, slope));
    s.position.addScaledVector(normal, .008);
    s.rotateY(rnd(-1, 1));
    s.scale.set(.03, .021, .054);
  }
  return g;
}
function bottomBun() {
  const g = new THREE.Group();
  put(g, surface(110, 24, (u, v) => { const a = u * TAU, r = 1.24 + .17 * Math.sin(Math.pow(v, .8) * Math.PI * .86); return [Math.cos(a) * r, v * .46, Math.sin(a) * r, u, v]; }), bunSkinMat('heel'));
  put(g, disc(1.24, 0), bunSkinMat('heel'));
  put(g, disc(1.31, .46), bunCrumbMat());
  return g;
}
function patty() {
  const g = new THREE.Group(), s = rnd(0, 9), p = new THREE.CylinderGeometry(1.42, 1.42, .3, 120, 8, false), a = p.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + .05 * wob(x * 2.4 + s, y * 9, z * 2.4) + .02 * Math.sin(Math.atan2(z, x) * 13 + s);
    a.setXYZ(i, x * k, y + .035 * wob(x * 4, z * 4 + s, y), z * k);
  }
  p.computeVertexNormals();
  put(g, p, pattyMats(), 0, .15);
  return g;
}
function cheese(turn) {
  const g = new THREE.Group();
  put(g, surface(90, 90, (u, v) => {
    const x = (u - .5) * 2.8, z = (v - .5) * 2.8, r = Math.hypot(x, z), over = Math.max(0, r - 1.47);
    const soft = r > 1.72 ? (1.72 + (r - 1.72) * .45) / r : 1;
    const k = (over > 0 ? (1.5 + over * .14) / r : 1) * soft;
    return [x * k, .035 - Math.min(.52, over * 1.05 + over * over * .5) + .006 * wob(x, z, 0), z * k, u * .8 + .1, v * .8 + .1];
  }), cheeseMat());
  g.rotation.y = turn;
  return g;
}
function tomatoes() {
  const g = new THREE.Group();
  for (const [x, z] of [[-.56, .3], [.6, .22], [0, -.6]]) { const t = tomatoSlice(.76, .2); t.position.set(x, .01 + rnd(0, .02), z); t.rotation.y = rnd(0, 3); g.add(t); }
  return g;
}
function lettuce(turn) {
  const g = new THREE.Group();
  put(g, surface(220, 20, (u, v) => {
    const a = u * TAU, r = v * (1.55 + .1 * Math.sin(a * 5 + turn) + .05 * Math.sin(a * 17));
    const frill = Math.pow(v, 3) * (.12 * Math.sin(a * 11 + turn) + .04 * Math.sin(a * 23));
    return [Math.cos(a) * r, .1 + frill - Math.pow(v, 4) * .07, Math.sin(a) * r, .5 + Math.cos(a) * v * .5, .5 + Math.sin(a) * v * .5];
  }), lettuceMat());
  g.rotation.y = turn;
  return g;
}
function sauceLayer(colour) {
  const g = new THREE.Group(), m = sauceMat(colour);
  put(g, new THREE.CylinderGeometry(1.28, 1.3, .08, 64), m, 0, .04);
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + rnd(-.15, .15); put(g, lump(.17, rnd(.07, .12), .17, .15), m, Math.cos(a) * 1.28, .03, Math.sin(a) * 1.28); }
  return g;
}
function jalapenos(n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const a = i * 2.4 + .4, r = .55 + (i % 3) * .25, j = jalapenoRing(.3); j.position.set(Math.cos(a) * r, .02, Math.sin(a) * r); j.rotation.set(rnd(-.08, .08), rnd(0, TAU), rnd(-.08, .08)); g.add(j); }
  return g;
}

/* layer heights and builders for the burger stack */
const BH = { bunB: .45, sauceB: .05, sauceX: .12, sauceT: .1, patty: .29, cheese: .07, egg: .2, jal: .07, tomato: .19, lettuce: .1, bunT: 1.05 };
const hOf = k => BH[k] ?? BH[k.replace(/\d$/, '')] ?? BH[k.replace(/X$/, '')];
const MK = {
  bunB: bottomBun, sauceB: () => sauceLayer(SAUCE.cream), patty1: patty, cheese1: () => cheese(.5), cheeseX: () => cheese(1.28),
  patty2: patty, cheese2: () => cheese(-.35), patty3: patty, cheese3: () => cheese(.9), egg: () => friedEgg(1.45),
  sauceX: () => new THREE.Group(), jal1: () => jalapenos(3), jal2: () => jalapenos(6), tomato: tomatoes,
  lettuce: () => lettuce(.3), lettuceX: () => lettuce(2), sauceT: () => sauceLayer(SAUCE.cream), bunT: topBun
};
const KIND = { cheeseX: 0, sauceX: 1, egg: 2, lettuceX: 3 };
function keysFor({ size = 1, spice = 0, ex = [] }) {
  const k = ['bunB', 'sauceB', 'patty1', 'cheese1'];
  if (ex.includes(0)) k.push('cheeseX');
  if (size >= 1) k.push('patty2', 'cheese2');
  if (size === 2) k.push('patty3', 'cheese3');
  if (ex.includes(2)) k.push('egg');
  if (ex.includes(1)) k.push('sauceX');
  if (spice > 0) k.push('jal' + spice);
  k.push('tomato', 'lettuce');
  if (ex.includes(3)) k.push('lettuceX');
  k.push('sauceT', 'bunT');
  return k;
}
function burgerRig(g) {
  const L = {}; let tl = null;
  const layout = keys => { let c = 0; const y = {}; keys.forEach(k => { y[k] = c; c += hOf(k); }); return { y, tot: c, k: Math.min(.98, 2.9 / c) * .82 }; };
  return {
    set(next, o = {}) {
      if (tl) { tl.progress(1); tl = null; }
      const nk = keysFor(next), pk = Object.keys(L), added = nk.filter(k => !L[k]), removed = pk.filter(k => !nk.includes(k));
      const anim = o.animate !== false && pk.length > 0, lay = layout(nk), ya = k => lay.y[k] - lay.tot / 2;
      removed.forEach(k => {
        const e = L[k]; delete L[k];
        if (anim) { gsap.to(e.position, { x: rnd(-3, 3), y: '+=3.5', duration: .55, ease: 'power2.in' }); gsap.to(e.scale, { x: .01, y: .01, z: .01, duration: .55, onComplete: () => g.remove(e) }); }
        else g.remove(e);
      });
      added.forEach(k => { const e = MK[k](); L[k] = e; g.add(e); e.position.y = ya(k); });
      if (!anim) { g.scale.setScalar(lay.k); return; }
      const idx = added.length ? Math.min(...added.map(k => nk.indexOf(k))) : nk.length, lift = added.length ? 1.9 : 0;
      if (added.length && o.hold) o.hold(true);
      const T = gsap.timeline({ onComplete: () => { tl = null; if (added.length && o.hold) o.hold(false); added.forEach(k => { if (o.onLanded) o.onLanded(KIND[k] ?? 's'); }); } });
      tl = T;
      T.to(g.scale, { x: lay.k, y: lay.k, z: lay.k, duration: .6, ease: 'power2.inOut' }, 0);
      nk.forEach((k, i) => { if (!added.includes(k)) T.to(L[k].position, { y: ya(k) + (i > idx ? lift : 0), duration: .55, ease: 'power2.inOut' }, 0); });
      added.forEach(k => { L[k].visible = false; });
      let c = .65;
      added.forEach(k => {
        const e = L[k], y = ya(k);
        T.set(e, { visible: true }, c);
        if (k === 'sauceX') { T.add(pourSauce(e, { path: zigzag(1.2, 1.2, 5, 9), y: .0, colour: SAUCE.ketchup, s: 1, dur: 2.4 }), c); c += 3.7; }
        else if (k === 'egg') {
          T.fromTo(e.position, { y: y + 3 }, { y, duration: .6, ease: 'power2.in', immediateRender: false }, c)
            .fromTo(e.scale, { x: .7, y: 1.3, z: .7 }, { x: 1, y: 1, z: 1, duration: .9, ease: 'elastic.out(1,.3)', immediateRender: false }, c + .6)
            .fromTo(e.userData.yolk.scale, { y: e.userData.yolk.scale.y * 1.5 }, { y: e.userData.yolk.scale.y, duration: 1, ease: 'elastic.out(1,.25)', immediateRender: false }, c + .62);
          c += 1.6;
        } else {
          T.fromTo(e.position, { y: y + 3.2 }, { y, duration: .75, ease: 'bounce.out', immediateRender: false }, c)
            .fromTo(e.rotation, { y: e.rotation.y + 1.4 }, { y: e.rotation.y, duration: .75, ease: 'power2.out', immediateRender: false }, c);
          c += .85;
        }
      });
      if (added.length) nk.forEach((k, i) => { if (!added.includes(k) && i > idx) T.to(L[k].position, { y: ya(k), duration: .6, ease: 'back.out(1.4)' }, c); });
    }
  };
}
export function burger({ size = 1, spice = 0, ex = [] } = {}) {
  reseed(21);
  const g = new THREE.Group(), rig = burgerRig(g);
  rig.set({ size, spice, ex }, { animate: false });
  g.rotation.x = .16;
  g.userData.burger = g.userData.food = true;
  g.userData.spin = 0;
  g.userData.rig = rig;
  return g;
}

const MAKE = {
  'smash-burger': () => burger(), 'crispy-fries': fries, 'chicken-wrap': wrap,
  margherita: () => pizza('margherita'), pepperoni: () => pizza('pepperoni'), 'garlic-bread': garlicBread
};
export const hasFood = slug => !!MAKE[slug];
export function makeFood(slug) {
  if (!MAKE[slug]) return null;
  const g = MAKE[slug]();
  g.userData.food = true;
  g.scale.multiplyScalar(slug === 'smash-burger' ? 1 : .86);
  g.userData.spin = g.rotation.y;
  return g;
}
