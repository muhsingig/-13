// One fixed WebGL canvas. The chosen pop travels: hero turntable → pinned "inside" story → its shop card.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildPop, buildIngredient, addLights, POP, CARD_ROT } from './pop3d.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const rand = (a, b) => a + Math.random() * (b - a);
const mod = (n, m) => ((n % m) + m) % m;

export function envFactory(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return env;
}

function pose(x, y, z, rx, ry, rz, s) { return { x, y, z, rx, ry, rz, s }; }
function mix(a, b, t) {
  return pose(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), lerp(a.rx, b.rx, t), lerp(a.ry, b.ry, t), lerp(a.rz, b.rz, t), lerp(a.s, b.s, t));
}
function apply(obj, p, squash = 0) {
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.set(p.rx, p.ry, p.rz);
  const s = Math.max(p.s, 0.0001);
  obj.scale.set(s * (1 - squash * 0.55), s * (1 + squash), s * (1 - squash * 0.55));
  obj.visible = p.s > 0.002;
}

const TILT = 0.2; // the turntable is seen slightly from above

export class Stage {
  constructor(canvas, flavours, { onSelect } = {}) {
    this.flavours = flavours;
    this.N = flavours.length;
    this.onSelect = onSelect || (() => {});
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }));
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.scene.environment = envFactory(r);
    addLights(this.scene);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
    this.camera.position.set(0, 0, 6);

    // two of every flavour on the turntable (one of each on narrow screens)
    this.pops = [];
    for (let j = 0; j < this.N * 2; j++) {
      const p = buildPop(flavours[j % this.N]);
      p.userData.j = j;
      this.scene.add(p);
      this.pops.push(p);
    }

    // the turntable: a frosted disc with studs on the rim
    this.table = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.05, 96),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.55 }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.025, 10, 120),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1 }),
    );
    ring.rotation.x = Math.PI / 2;
    const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#18130F', roughness: 0.4 }), 40);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 0.93, 0.035, Math.sin(a) * 0.93); studs.setMatrixAt(i, m4); }
    this.table.add(disc, ring, studs);
    this.scene.add(this.table);

    // floating ingredient bits around the hero, one cluster per flavour
    const anchors = [[0.43, 0.36, -0.8], [0.08, 0.42, -2.0], [0.46, -0.34, 0.2], [-0.02, -0.42, -1.4], [0.3, 0.12, -3.0], [-0.44, 0.42, -2.4]];
    this.floaters = flavours.map((f, fi) => {
      const g = new THREE.Group();
      anchors.forEach((a, i) => {
        const m = buildIngredient(f.ingredients[i % f.ingredients.length]);
        m.userData = { a, spin: new THREE.Vector3(rand(-0.6, 0.6), rand(-0.8, 0.8), rand(-0.4, 0.4)), ph: rand(0, 6), base: rand(1.1, 1.6) };
        m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
        g.add(m);
      });
      g.userData.amt = fi === 0 ? 1 : 0;
      this.scene.add(g);
      return g;
    });

    this.bursts = {};
    this.cur = 0;
    this.target = 0;
    this.heroIn = 0;
    this.live = false;
    this.time = 0;
    this.ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false };
    this.poke = -1;
    this.drag = null;
    this.raycaster = new THREE.Raycaster();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.vw = w; this.vh = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.wh = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.ww = this.wh * this.camera.aspect;
    this.portrait = this.camera.aspect < 0.85;
    this.M = this.N;
    // turntable geometry
    this.base = Math.min(0.74, (this.wh * (this.portrait ? 0.3 : 0.44)) / POP.span, (this.ww * 0.42) / 1.16);
    this.R = this.portrait ? Math.min(this.ww * 0.36, 0.95) : Math.min(this.ww * 0.19, 1.5);
    this.tcx = this.portrait ? 0 : this.ww * 0.1;
    this.tvis = this.portrait ? this.wh * 0.14 : -this.wh * 0.02; // visual centre of the front pop
    // ring centre height chosen so the front pop's visual centre sits at tvis
    this.tcy = this.tvis + this.R * Math.sin(TILT) - POP.centerY * this.base;
    this.dragPx = this.portrait ? w * 0.32 : Math.max(120, w * 0.09);

    // the inside story keyframes
    const S = Math.min(1.12, (this.ww * 0.52) / 1.16, (this.wh * (this.portrait ? 0.44 : 0.62)) / POP.span);
    this.S = S;
    const px = this.portrait ? 0 : this.ww * 0.02;
    const py = this.portrait ? this.wh * 0.03 : 0.05;
    const z2 = this.portrait ? 1.0 : 2.5, rz2 = this.portrait ? 0.15 : 0.4, depthK = (6 - z2) / 6;
    const L = (POP.bottom + 0.41) * -S; // pivot → middle of the visible stick
    const tx = (this.portrait ? 0 : this.ww * 0.04) * depthK, ty = (this.portrait ? -0.65 : -0.12) * depthK;
    this.keys = [
      pose(px, py - POP.centerY * S * 0.35, 0, 0.12, -0.5, -0.34, S),
      pose(px, py - POP.centerY * S * 0.3, 0, 0.06, Math.PI - 0.42, 0.16, S),
      pose(tx - L * Math.sin(rz2), ty + L * Math.cos(rz2), z2, 0.18, Math.PI * 2 + 0.08, rz2, S),
      pose(px, py - POP.centerY * S * 0.3, 0, 0.1, Math.PI * 4 - 0.35, -0.22, S),
    ];
  }

  // ---------- selection ----------
  get selected() { return mod(Math.round(this.target), this.N); }
  get selectedJ() { return mod(Math.round(this.target), this.M); }
  emit() { if (this.selected !== this.lastEmit) { this.lastEmit = this.selected; this.onSelect(this.selected); } }
  step(dir) { this.target = Math.round(this.target) + dir; this.emit(); }
  selectFlavour(fi) {
    let d = fi - this.selected;
    if (d > this.N / 2) d -= this.N;
    if (d < -this.N / 2) d += this.N;
    if (d) { this.target = Math.round(this.target) + d; this.emit(); }
  }
  offset(j) { const M = this.M; return mod(j - this.cur + M / 2, M) - M / 2; }

  // ---------- pointer ----------
  setPointer(cx, cy) { this.ptr.tx = (cx / this.vw) * 2 - 1; this.ptr.ty = -(cy / this.vh) * 2 + 1; this.ptr.on = true; }
  dragStart(x) { this.drag = { x0: x, cur0: this.cur, lx: x, lt: performance.now(), v: 0 }; }
  dragMove(x) {
    const d = this.drag;
    if (!d) return;
    const now = performance.now();
    this.cur = d.cur0 - (x - d.x0) / this.dragPx;
    d.v = lerp(d.v, -(x - d.lx) / this.dragPx / Math.max(0.008, (now - d.lt) / 1000), 0.35);
    d.lx = x; d.lt = now;
    this.target = this.cur;
    this.emit();
  }
  dragEnd() {
    if (!this.drag) return;
    const v = clamp(this.drag.v, -6, 6);
    this.drag = null;
    this.target = Math.round(this.cur + v * 0.22);
    this.emit();
  }
  pick(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / this.vw) * 2 - 1, -(clientY / this.vh) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const bodies = this.pops.filter((p) => p.visible).map((p) => p.userData.body);
    const hit = this.raycaster.intersectObjects(bodies, false)[0];
    return hit ? hit.object.parent.userData.j : -1;
  }
  // tap: front pop jiggles (returns 'front'), any other pop spins to the front
  tap(clientX, clientY) {
    const j = this.pick(clientX, clientY);
    if (j < 0) return false;
    const d = this.offset(j);
    if (Math.abs(d) < 0.35) { this.poke = 0; return 'front'; }
    this.target = Math.round(this.target + d);
    this.emit();
    return true;
  }
  // screen position (px) of the top of the front pop, for the speech bubble
  frontScreen() {
    const p = this.pops[this.selectedJ];
    const v = new THREE.Vector3(0, POP.top * 1.05, 0).applyMatrix4(p.matrixWorld).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.vw, y: (-v.y * 0.5 + 0.5) * this.vh };
  }
  reveal() { this.live = true; }

  heroPose(d, t) {
    const th = (d / this.M) * Math.PI * 2, R = this.R, b = this.base;
    const rz = R * Math.cos(th);
    const p = pose(this.tcx + R * Math.sin(th), this.tcy - rz * Math.sin(TILT), -R + rz * Math.cos(TILT), TILT * 0.7, th, 0, b);
    const idle = this.reduced ? 0 : clamp(1 - Math.abs(d) * 1.6);
    p.ry += Math.sin(t * 0.8) * 0.12 * idle + this.ptr.x * 0.55 * idle;
    p.rx += -this.ptr.y * 0.22 * idle;
    p.y += Math.sin(t * 1.3) * 0.03 * idle + 0.06 * idle;
    return p;
  }

  burstFor(fi) {
    if (this.bursts[fi]) return this.bursts[fi];
    const f = this.flavours[fi];
    const g = new THREE.Group();
    for (let i = 0; i < 46; i++) {
      const m = buildIngredient(f.ingredients[i % f.ingredients.length]);
      const a = rand(0, Math.PI * 2);
      m.userData = {
        dir: new THREE.Vector3(Math.cos(a) * 1.45, Math.sin(a), rand(-0.5, 1.15)).normalize(),
        dist: rand(1.6, 5.2), spin: new THREE.Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3)), s: rand(1.1, 2.3), delay: rand(0, 0.25),
        ox: 0, oy: 0,
      };
      m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
      g.add(m);
    }
    g.visible = false;
    this.scene.add(g);
    this.bursts[fi] = g;
    return g;
  }

  // ---------- per frame ----------
  update(dt, L) {
    this.time += dt;
    const t = this.time, vh = this.vh;
    const nowS = performance.now() / 1000;
    const rdt = this.lastNow ? Math.min(0.5, nowS - this.lastNow) : dt; // wall clock, survives slow frames
    this.lastNow = nowS;
    if (!this.drag) this.cur += (this.target - this.cur) * (1 - Math.exp(-dt * 5));
    this.ptr.x += (this.ptr.tx - this.ptr.x) * (1 - Math.exp(-dt * 6));
    this.ptr.y += (this.ptr.ty - this.ptr.y) * (1 - Math.exp(-dt * 6));
    if (this.live) this.heroIn = Math.min(1, this.heroIn + rdt / 1.5);
    if (this.poke >= 0) { this.poke += rdt; if (this.poke > 1.2) this.poke = -1; }

    const y = L.y;
    const k = ease(clamp(y / Math.max(1, L.insideTop)));
    const insideEnd = L.insideTop + L.insideH - vh;
    const ip = clamp((y - L.insideTop) / Math.max(1, L.insideH - vh));
    const s = ip * 4;
    const q = clamp((y - insideEnd) / (vh * 0.8));

    const i0 = Math.min(3, Math.floor(s)), fr = s - i0;
    let ins = this.keys[i0];
    if (i0 < 3 && fr > 0.62) ins = mix(this.keys[i0], this.keys[i0 + 1], ease((fr - 0.62) / 0.38));
    if (!this.reduced) { ins = { ...ins }; ins.ry += Math.sin(t * 0.6) * 0.06; ins.y += Math.sin(t * 1.1) * 0.025; }

    let cardPose = null;
    if (L.cardRect) {
      const r = L.cardRect;
      const cx = ((r.left + r.width / 2) / this.vw - 0.5) * this.ww;
      const cy = (0.5 - (r.top + r.height / 2) / vh) * this.wh;
      const sc = ((r.height / vh) * this.wh * 0.805) / POP.span;
      cardPose = pose(cx, cy - POP.centerY * sc, 0, CARD_ROT.x, CARD_ROT.y + Math.PI * 4, CARD_ROT.z, sc);
    }

    // turntable entrance: drops in from above and settles
    const inE = easeOut(clamp(this.heroIn / 0.8));
    const drop = (1 - inE) * this.wh * 0.9;
    const tableS = this.R * 1.2 * (1 - clamp(k * 2.2)) * inE;
    this.table.visible = tableS > 0.01;
    this.table.position.set(this.tcx, this.tcy + POP.bottom * this.base * Math.cos(TILT) - 0.02 + drop * 0.4, -this.R);
    this.table.rotation.set(TILT, -(this.cur / this.M) * Math.PI * 2, 0);
    this.table.scale.set(tableS, 1, tableS);

    const selJ = this.selectedJ;
    const squash = this.poke >= 0 ? Math.exp(-this.poke * 4.5) * Math.sin(this.poke * 22) * 0.16 : 0;
    for (const p of this.pops) {
      const j = p.userData.j;
      if (j >= this.M) { p.visible = false; continue; }
      const d = this.offset(j);
      const hp = this.heroPose(d, t);
      const inT = clamp((this.heroIn - (Math.abs(d) / this.M) * 0.8) / 0.55);
      hp.y += (1 - easeOut(inT)) * this.wh * 1.1;
      hp.rz += (1 - easeOut(inT)) * 0.5;
      if (!this.live) hp.s = 0;

      if (j === selJ) {
        let pz = k < 1 ? mix(hp, ins, k) : ins;
        if (q > 0 && cardPose) pz = mix(ins, cardPose, ease(q));
        apply(p, pz, k < 0.05 ? squash : 0);
      } else {
        const kk = clamp(k * 2.4);
        hp.y -= kk * this.wh * 0.2;
        hp.s *= 1 - easeOut(kk);
        apply(p, hp);
      }
    }

    // hero floaters
    const sel = this.selected;
    this.floaters.forEach((g, fi) => {
      const want = fi === sel && this.live ? 1 : 0;
      g.userData.amt += (want - g.userData.amt) * (1 - Math.exp(-dt * 4));
      const amt = g.userData.amt * (1 - k);
      g.visible = amt > 0.01;
      if (!g.visible) return;
      for (const m of g.children) {
        const u = m.userData;
        const ax = this.portrait ? u.a[0] * 1.05 : u.a[0];
        m.position.set(ax * this.ww + this.ptr.x * 0.12 * (1 - u.a[2] * 0.2), u.a[1] * this.wh + Math.sin(t * 0.9 + u.ph) * 0.08 + k * 2.5 + this.ptr.y * 0.08, u.a[2]);
        m.rotation.x += u.spin.x * dt * 0.5; m.rotation.y += u.spin.y * dt * 0.5; m.rotation.z += u.spin.z * dt * 0.5;
        m.scale.setScalar(u.base * this.base * easeOut(amt));
      }
    });

    // ingredient burst in step 4, shoved around by the cursor
    const bAmt = clamp((s - 3.0) / 0.8);
    Object.entries(this.bursts).forEach(([fi, g]) => { if (+fi !== sel) g.visible = false; });
    if (bAmt > 0 && bAmt < 1 && q < 1) {
      const g = this.burstFor(sel);
      g.visible = true;
      const sp = this.pops[selJ].position;
      for (const m of g.children) {
        const u = m.userData;
        const b = clamp((bAmt - u.delay) / (1 - u.delay));
        const e = easeOut(b);
        const bx = sp.x + u.dir.x * u.dist * e * (this.portrait ? 0.6 : 1), by = sp.y + u.dir.y * u.dist * e, bz = u.dir.z * u.dist * e * 1.1;
        let px = 0, py = 0;
        if (this.ptr.on) {
          const depth = (6 - bz) / 6;
          const dx = bx - this.ptr.x * this.ww * 0.5 * depth, dy = by - this.ptr.y * this.wh * 0.5 * depth;
          const dist = Math.hypot(dx, dy) || 1, rad = 1.1 * depth;
          const push = Math.max(0, rad - dist) / rad;
          px = (dx / dist) * push * 1.1; py = (dy / dist) * push * 1.1;
        }
        u.ox += (px - u.ox) * (1 - Math.exp(-dt * 7));
        u.oy += (py - u.oy) * (1 - Math.exp(-dt * 7));
        m.position.set(bx + u.ox, by + u.oy, bz);
        m.rotation.set(u.spin.x * b * 2 + u.ox * 2, u.spin.y * b * 2 + u.oy * 2, u.spin.z * b * 2);
        m.scale.setScalar(u.s * this.S * Math.sin(Math.PI * clamp(b * 1.05)) * (b > 0 ? 1 : 0));
      }
    } else if (this.bursts[sel]) this.bursts[sel].visible = false;

    this.renderer.render(this.scene, this.camera);
    return { k, ip, s, step: Math.min(3, Math.floor(s + 0.38)), q, burst: bAmt };
  }
}
