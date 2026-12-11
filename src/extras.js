/* Extras that land ON a dish as real 3D objects (cheese, sauce poured from a bottle, fried egg, salad, chilli).
   Works for any dish: the dish only supplies an "anchor" (where the top surface is and which way is up). */
import * as THREE from 'three';
import gsap from 'gsap';
import { TAU } from './pbr.js';
import { rnd, zigzag, pourSauce, SAUCE, shred, meltBlob, friedEgg, leafPiece, tomatoSlice, cucumberSlice, onionRing, chilliSlice, chilliFlake } from './ingredients.js';

export class Extras {
  /* anchor: { pos: Vector3, up: Vector3, rx, rz }  (coordinates of `host`) */
  constructor(host, a) {
    this.root = new THREE.Group();
    this.root.position.copy(a.pos);
    this.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.up.clone().normalize());
    host.add(this.root);
    this.rx = a.rx; this.rz = a.rz; this.u = Math.min(a.rx, a.rz); this.items = {};
  }
  /* ex: chosen extras (0 cheese, 1 sauce, 2 egg, 3 salad), spice: 0..2 */
  set(ex, spice, o = {}) {
    const want = new Set(ex.map(i => 'x' + i)); if (spice > 0) want.add('s' + spice);
    Object.keys(this.items).forEach(k => { if (!want.has(k)) this.remove(k); });
    want.forEach(k => { if (!this.items[k]) this.add(k, o); });
  }
  inEllipse(k = .9) { const a = rnd(0, TAU), r = Math.sqrt(rnd(0, 1)) * k; return [Math.cos(a) * this.rx * r, Math.sin(a) * this.rz * r]; }
  add(k, o) {
    const g = new THREE.Group(); this.root.add(g);
    const it = { g, tl: null }; this.items[k] = it;
    const kind = k[0] === 'x' ? +k.slice(1) : 's', u = this.u;
    if (o.hold) o.hold(true);
    const done = () => { if (o.hold) o.hold(false); if (o.onLanded) o.onLanded(kind); };
    const tl = gsap.timeline({ onComplete: done }); it.tl = tl;
    if (kind === 0) this.cheese(g, tl, u);
    else if (kind === 1) tl.add(pourSauce(g, { path: zigzag(this.rx, this.rz, this.rz < this.rx * .6 ? 4 : 5, 9), y: .035, colour: SAUCE.ketchup, s: Math.min(1.3, Math.max(.5, u / 1.4 * 1.1)), dur: 2.4 }), 0);
    else if (kind === 2) this.egg(g, tl, u);
    else if (kind === 3) this.salad(g, tl, u);
    else this.chilli(g, tl, u, +k.slice(1));
  }
  remove(k) {
    const it = this.items[k]; if (!it) return; delete this.items[k];
    if (it.tl) it.tl.progress(1);
    gsap.to(it.g.scale, { x: .01, y: .01, z: .01, duration: .35, ease: 'power2.in', onComplete: () => this.root.remove(it.g) });
    gsap.to(it.g.position, { y: .6 * this.u, duration: .35 });
  }
  /* shredded mozzarella rains down, then melts into glossy, blistered pools */
  cheese(g, tl, u) {
    const n = 54, sc = u / 1.4 * 1.15;
    for (let i = 0; i < n; i++) {
      const m = shred(), [x, z] = this.inEllipse(.94), y = .03 + rnd(0, .05) * sc;
      m.scale.setScalar(sc); g.add(m);
      m.position.set(x + rnd(-.3, .3) * u, y + u * (1.7 + rnd(0, 1.3)), z + rnd(-.3, .3) * u);
      m.rotation.set(rnd(-2, 2), rnd(0, TAU), rnd(-2, 2));
      tl.to(m.position, { x, y, z, duration: .55 + rnd(0, .35), ease: 'power1.in' }, i * .016)
        .to(m.rotation, { x: rnd(-.2, .2), y: rnd(0, TAU), z: rnd(-.2, .2), duration: .7, ease: 'power1.out' }, i * .016);
    }
    for (let i = 0; i < 8; i++) {
      const b = meltBlob(u * rnd(.22, .4)), [x, z] = this.inEllipse(.8);
      b.position.set(x, .02 + i * .004, z); b.rotation.y = rnd(0, TAU); b.scale.setScalar(.01); g.add(b);
      tl.to(b.scale, { x: 1, y: 1, z: 1, duration: .7, ease: 'power2.out' }, 1.0 + i * .05);
    }
  }
  /* a fried egg drops, splats and the yolk wobbles */
  egg(g, tl, u) {
    const e = friedEgg(u * .66); e.position.set(rnd(-.1, .1) * this.rx, u * 2.4, rnd(-.1, .1) * this.rz); e.rotation.y = rnd(0, TAU); g.add(e);
    tl.to(e.position, { y: .03, duration: .6, ease: 'power2.in' }, 0)
      .fromTo(e.scale, { x: .7, y: 1.3, z: .7 }, { x: 1, y: 1, z: 1, duration: .9, ease: 'elastic.out(1,.3)', immediateRender: false }, .6)
      .fromTo(e.userData.yolk.scale, { y: e.userData.yolk.scale.y * 1.5 }, { y: e.userData.yolk.scale.y, duration: 1, ease: 'elastic.out(1,.25)', immediateRender: false }, .62);
  }
  /* lettuce, tomato, cucumber and red onion tumble down */
  salad(g, tl, u) {
    const kinds = ['leaf', 'tomato', 'leaf', 'cuke', 'onion', 'leaf', 'tomato', 'onion'];
    kinds.forEach((t, i) => {
      const m = t === 'leaf' ? leafPiece(u * .5) : t === 'tomato' ? tomatoSlice(u * .24, u * .06) : t === 'cuke' ? cucumberSlice(u * .21, u * .055) : onionRing(u * .26);
      const [x, z] = this.inEllipse(.8), y = .04 + i * .012 * u;
      m.rotation.set(0, rnd(0, TAU), 0); m.position.set(x + rnd(-.4, .4) * u, y + u * (1.8 + rnd(0, 1)), z + rnd(-.4, .4) * u);
      const sx = m.rotation.x = rnd(-2.2, 2.2); m.rotation.z = rnd(-2.2, 2.2); g.add(m);
      tl.to(m.position, { x, y, z, duration: .7, ease: 'power2.in' }, i * .1)
        .to(m.rotation, { x: t === 'leaf' ? rnd(-.2, .2) : rnd(-.08, .08), z: rnd(-.2, .2), duration: .8, ease: 'back.out(1.6)' }, i * .1 + .1);
    });
  }
  /* sliced green chillies and red chilli flakes */
  chilli(g, tl, u, level) {
    const ns = level * 5, nf = level * 16;
    for (let i = 0; i < ns + nf; i++) {
      const sl = i < ns, m = sl ? chilliSlice(u * .11) : chilliFlake(u * .06), [x, z] = this.inEllipse(.85);
      m.position.set(x, u * (1.2 + rnd(0, .9)), z); if (sl) m.rotation.set(rnd(-.5, .5), rnd(0, TAU), rnd(-.5, .5)); g.add(m);
      tl.to(m.position, { y: sl ? .045 * u : .02, duration: .45, ease: 'power2.in' }, i * .02);
      if (sl) tl.to(m.rotation, { x: rnd(-.12, .12), z: rnd(-.12, .12), duration: .45 }, i * .02);
    }
  }
}
