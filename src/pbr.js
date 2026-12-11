/* Realistic rendering foundation for the food models:
   studio environment lighting, procedural textures (albedo + normal), physically based materials.
   Filmic grading is applied inside the food materials only, so the rest of the site looks exactly as before. */
import * as THREE from 'three';

export const TAU = Math.PI * 2;

/* ---------- studio environment (soft boxes) used for reflections and fill light ---------- */
let ENV = null;
export const setEnv = t => { ENV = t; };
export function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  const sg = new THREE.SphereGeometry(30, 32, 16), p = sg.attributes.position, col = [];
  const top = new THREE.Color(0x9a948c), mid = new THREE.Color(0x4d4944), bot = new THREE.Color(0x2a221c);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 30, c = (t > 0 ? mid.clone().lerp(top, t) : mid.clone().lerp(bot, -t));
    col.push(c.r, c.g, c.b);
  }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); es.add(m); };
  box(16, .4, 12, 0, 12, 2, new THREE.Color(9, 8.5, 7.6));    /* big warm overhead softbox */
  box(.4, 9, 9, -13, 3, 3, new THREE.Color(3.0, 3.3, 3.8));   /* cool fill, left */
  box(.4, 8, 8, 13, 4, -2, new THREE.Color(4.2, 3.6, 2.8));   /* warm key, right */
  box(10, 6, .4, 0, 3, -14, new THREE.Color(2.6, 2.6, 2.8));  /* rim light, behind */
  box(10, .4, 8, 0, -8, 2, new THREE.Color(1.1, .85, .65));   /* warm bounce from below */
  const t = pm.fromScene(es, .03).texture; pm.dispose();
  return t;
}

/* ---------- seeded, tileable noise ---------- */
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/* value-noise fbm, tiles on the unit square. p = lattice period at the first octave (integer) */
export function fbm(x, y, { p = 8, o = 4, s = 1 } = {}) {
  let a = 0, amp = .5, f = 1, norm = 0;
  for (let k = 0; k < o; k++) {
    const per = p * f, X = x * per, Y = y * per, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const m = (i, j) => hash(((i % per) + per) % per, ((j % per) + per) % per, s + k * 7);
    const v = m(x0, y0) * (1 - sx) * (1 - sy) + m(x0 + 1, y0) * sx * (1 - sy) + m(x0, y0 + 1) * (1 - sx) * sy + m(x0 + 1, y0 + 1) * sx * sy;
    a += v * amp; norm += amp; amp *= .5; f *= 2;
  }
  return a / norm;
}

/* ---------- canvas helpers ---------- */
export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/* fn(u, v, i, j) -> [r,g,b,(a)] in 0..255. Row 0 of the canvas is the TOP of the texture (v = 1 in uv space). */
export function paint(w, h, fn) {
  const c = cv(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = (j * w + i) * 4, q = fn(i / w, j / h, i, j);
    d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3] === undefined ? 255 : q[3];
  }
  x.putImageData(id, 0, 0);
  return c;
}
export function heightField(w, h, fn) {
  const a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = fn(i / w, j / h, i, j);
  return a;
}
/* height map -> tangent-space normal map (wraps at the edges so tiling stays seamless) */
export function normalFrom(hf, w, h, k = 12) {
  const c = cv(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data;
  const H = (i, j) => hf[((j + h) % h) * w + ((i + w) % w)], kk = k * w / 256;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const nx = -(H(i + 1, j) - H(i - 1, j)) * kk, ny = (H(i, j + 1) - H(i, j - 1)) * kk, l = Math.hypot(nx, ny, 1), o = (j * w + i) * 4;
    d[o] = (nx / l * .5 + .5) * 255; d[o + 1] = (ny / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; d[o + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  return c;
}
export function tex(canvas, { srgb = true, repeat = null, clamp = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

/* ---------- materials ---------- */
const ACES = 'vec3 cvAces(vec3 x){x*=.78;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}';
function grade(shader) { /* filmic tone curve + sRGB encode, for this material only */
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + ACES)
    .replace('#include <encodings_fragment>', 'gl_FragColor.rgb = pow(cvAces(gl_FragColor.rgb), vec3(1.0 / 2.2));');
}
/* colour is given the way you would write it in CSS (sRGB hex) */
export function pbr(o = {}) {
  const { map, normal, rough = .6, metal = 0, color = 0xffffff, cc = 0, ccr = .25, ns = 1, env = 1, side = THREE.DoubleSide, ...rest } = o;
  const P = { color: new THREE.Color(color).convertSRGBToLinear(), roughness: rough, metalness: metal, envMap: ENV, envMapIntensity: env, side, ...rest };
  if (rest.emissive !== undefined) P.emissive = new THREE.Color(rest.emissive).convertSRGBToLinear();
  if (map) P.map = map;
  if (normal) { P.normalMap = normal; P.normalScale = new THREE.Vector2(ns, ns); }
  let m;
  if (cc > 0) { P.clearcoat = cc; P.clearcoatRoughness = ccr; m = new THREE.MeshPhysicalMaterial(P); }
  else m = new THREE.MeshStandardMaterial(P);
  m.onBeforeCompile = grade;
  m.customProgramCacheKey = () => 'cravora-grade';
  return m;
}
