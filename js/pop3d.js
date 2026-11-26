// Procedural ice pops and ingredients. No external models: everything is built from three.js primitives.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1.0, H = 1.45, DEPTH = 0.28, BT = 0.09, BS = 0.08;
const STICK_W = 0.2, STICK_H = 1.36, STICK_OUT = 0.82;
export const POP = {
  top: H / 2 + BS,
  bottom: -(H / 2 + BS) - STICK_OUT,
  face: DEPTH / 2 + BT,
};
POP.span = POP.top - POP.bottom;           // full visual height incl. stick
POP.centerY = (POP.top + POP.bottom) / 2;  // visual centre relative to the pivot

const rand = (a, b) => a + Math.random() * (b - a);

function roundedRect(w, h, rt, rb) {
  const s = new THREE.Shape();
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  s.moveTo(x0 + rb, y0);
  s.lineTo(x1 - rb, y0);
  s.absarc(x1 - rb, y0 + rb, rb, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - rt);
  s.absarc(x1 - rt, y1 - rt, rt, 0, Math.PI / 2, false);
  s.lineTo(x0 + rt, y1);
  s.absarc(x0 + rt, y1 - rt, rt, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + rb);
  s.absarc(x0 + rb, y0 + rb, rb, Math.PI, Math.PI * 1.5, false);
  // absarc joins leave near-duplicate points, which pinch the bevel; rebuild from clean points
  const pts = [];
  for (const p of s.getPoints(40)) {
    if (!pts.length || p.distanceTo(pts[pts.length - 1]) > 1e-4) pts.push(p);
  }
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-4) pts.pop();
  return new THREE.Shape(pts);
}

let bodyGeo = null;
function getBodyGeo() {
  if (bodyGeo) return bodyGeo;
  const g = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.44, 0.16), {
    depth: DEPTH, bevelEnabled: true, bevelThickness: BT, bevelSize: BS,
    bevelSegments: 10, curveSegments: 36,
  });
  g.translate(0, 0, -DEPTH / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  bodyGeo = mergeVertices(g, 1e-4);
  bodyGeo.computeVertexNormals();
  return bodyGeo;
}

// inside-the-outline test for scattering inclusions on the faces
function insideBody(x, y, pad) {
  const rt = 0.44, x1 = W / 2 - pad, y1 = H / 2 - pad;
  if (Math.abs(x) > x1 || Math.abs(y) > y1) return false;
  if (y > H / 2 - rt) {
    const cx = Math.sign(x) * (W / 2 - rt), cy = H / 2 - rt;
    if (Math.abs(x) > W / 2 - rt && Math.hypot(x - cx, y - cy) > rt - pad) return false;
  }
  return true;
}

function bodyMaterial(f) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(f.pop),
    roughness: 0.46, metalness: 0,
    clearcoat: 0.55, clearcoatRoughness: 0.32,
    sheen: 0.22, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff'),
  });
  const dip = f.dip;
  m.userData.uniforms = {
    uDipColor: { value: new THREE.Color(dip ? dip.color : '#000') },
    uDipY: { value: dip ? dip.y : 0 },
    uDipDir: { value: dip ? dip.dir : 1 },
    uDipOn: { value: dip ? 1 : 0 },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, m.userData.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLocal;
uniform vec3 uDipColor; uniform float uDipY; uniform float uDipDir; uniform float uDipOn;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wave = uDipY + 0.035 * sin(vLocal.x * 13.0 + 0.6) + 0.018 * sin(vLocal.x * 31.0 + 1.7) + 0.02 * sin(vLocal.z * 9.0);
float dipM = uDipDir > 0.0 ? smoothstep(wave - 0.008, wave + 0.008, vLocal.y) : smoothstep(wave + 0.008, wave - 0.008, vLocal.y);
diffuseColor.rgb = mix(diffuseColor.rgb, uDipColor, dipM * uDipOn);`);
  };
  m.customProgramCacheKey = () => 'popdip';
  return m;
}

// ---------- canvas textures ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function stickTexture(joke) {
  // canvas maps onto the stick's shape coords: x ∈ [-0.1, 0.1], y ∈ [-0.68, 0.68]
  const tex = canvasTex(160, 1088, (g, w, h) => {
    g.fillStyle = '#E4C796';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { // grain
      g.strokeStyle = `rgba(150,105,55,${rand(0.08, 0.22)})`;
      g.lineWidth = rand(1, 3);
      const x = rand(0, w);
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + rand(-8, 8), h * 0.3, x + rand(-8, 8), h * 0.7, x + rand(-6, 6), h);
      g.stroke();
    }
    // joke printed along the protruding part (lower ~60% of the canvas), reading bottom → top
    g.save();
    g.translate(w / 2, h * 0.70);
    g.rotate(-Math.PI / 2);
    g.fillStyle = 'rgba(70,38,18,0.88)';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 25px "Bricolage Grotesque", system-ui, sans-serif';
    fitText(g, joke[0], 0, -26, 600);
    g.font = '500 25px "Bricolage Grotesque", system-ui, sans-serif';
    fitText(g, joke[1], 0, 12, 600);
    g.font = '800 17px "DM Mono", monospace';
    g.fillStyle = 'rgba(70,38,18,0.55)';
    g.fillText('STICKLER · NO. ' + String(Math.floor(rand(10, 99))).padStart(3, '0'), 0, 50);
    g.restore();
  });
  tex.repeat.set(1 / STICK_W, 1 / STICK_H);
  tex.offset.set(0.5, 0.5);
  return tex;
}

function fitText(g, text, x, y, maxW) {
  let size = parseInt(g.font.match(/(\d+)px/)[1], 10);
  while (g.measureText(text).width > maxW && size > 12) {
    size -= 1;
    g.font = g.font.replace(/\d+px/, size + 'px');
  }
  g.fillText(text, x, y);
}

let wordmarkTex = null;
function getWordmark() {
  if (wordmarkTex) return wordmarkTex;
  wordmarkTex = canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 88px "Bricolage Grotesque", system-ui, sans-serif';
    g.fillText('STICKLER', w / 2, h / 2 + 4);
  });
  return wordmarkTex;
}

// ---------- the pop ----------
const stickGeoCache = { geo: null };
function getStickGeo() {
  if (stickGeoCache.geo) return stickGeoCache.geo;
  const s = roundedRect(STICK_W, STICK_H, STICK_W / 2, STICK_W / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -0.015);
  stickGeoCache.geo = g;
  return g;
}

const inclGeos = {};
function inclusionGeo(kind) {
  if (inclGeos[kind]) return inclGeos[kind];
  let g;
  switch (kind) {
    case 'flake': g = new THREE.BoxGeometry(0.05, 0.03, 0.012); break;
    case 'seed': g = new THREE.SphereGeometry(0.011, 6, 4); g.scale(1, 1.5, 0.6); break;
    case 'berry': g = new THREE.SphereGeometry(0.055, 14, 10); g.scale(1, 0.9, 0.6); break;
    case 'nut': g = new THREE.DodecahedronGeometry(0.04, 0); g.scale(1.2, 0.8, 0.6); break;
    case 'coco': g = new THREE.BoxGeometry(0.07, 0.016, 0.01); break;
    default: g = new THREE.SphereGeometry(0.02, 6, 4);
  }
  inclGeos[kind] = g;
  return g;
}

export function buildPop(f) {
  const group = new THREE.Group();
  const bodyMat = bodyMaterial(f);
  const body = new THREE.Mesh(getBodyGeo(), bodyMat);
  group.add(body);

  // embossed wordmark on the front face
  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.155),
    new THREE.MeshStandardMaterial({ map: getWordmark(), transparent: true, opacity: 0.34, roughness: 0.4, depthWrite: false }),
  );
  mark.position.set(0, -0.36, POP.face + 0.002);
  group.add(mark);

  // inclusions scattered on both faces
  const inc = f.inclusion;
  if (inc) {
    const mesh = new THREE.InstancedMesh(
      inclusionGeo(inc.kind),
      new THREE.MeshPhysicalMaterial({ color: inc.color, roughness: inc.kind === 'berry' ? 0.35 : 0.6, clearcoat: 0.4 }),
      inc.count * 2,
    );
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    let n = 0, guard = 0;
    while (n < inc.count * 2 && guard++ < 4000) {
      const x = rand(-W / 2, W / 2), y = rand(-H / 2, H / 2);
      if (!insideBody(x, y, 0.06)) continue;
      if (inc.region === 'dip' && f.dip) {
        const above = y > f.dip.y + 0.05;
        if ((f.dip.dir > 0 && !above) || (f.dip.dir < 0 && y > f.dip.y - 0.05)) continue;
      }
      const side = n % 2 === 0 ? 1 : -1;
      p.set(x, y, side * (POP.face - 0.004));
      e.set(rand(-0.4, 0.4), rand(-0.4, 0.4), rand(0, Math.PI * 2));
      q.setFromEuler(e);
      const s = rand(0.7, 1.3);
      sc.set(s, s, s);
      m4.compose(p, q, sc);
      mesh.setMatrixAt(n++, m4);
    }
    mesh.count = n;
    group.add(mesh);
  }

  // the stick (joke faces front)
  const stickMat = new THREE.MeshStandardMaterial({ map: stickTexture(f.joke), roughness: 0.78 });
  const stick = new THREE.Mesh(getStickGeo(), stickMat);
  stick.position.y = -(H / 2 + BS) - STICK_OUT + STICK_H / 2;
  group.add(stick);

  group.userData = { flavour: f, body, stick };
  return group;
}

// ---------- ingredients ----------
const ingCache = {};
const pm = (o) => new THREE.MeshPhysicalMaterial(o);

function jitter(geo, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * (1 + rand(-amt, amt)), p.getY(i) * (1 + rand(-amt, amt)), p.getZ(i) * (1 + rand(-amt, amt)));
  }
  geo.computeVertexNormals();
  return geo;
}

function leafShape(len) {
  const s = new THREE.Shape();
  s.moveTo(0, -len / 2);
  s.bezierCurveTo(len * 0.42, -len * 0.3, len * 0.36, len * 0.3, 0, len / 2);
  s.bezierCurveTo(-len * 0.36, len * 0.3, -len * 0.42, -len * 0.3, 0, -len / 2);
  return s;
}

function ingredientParts(type) {
  if (ingCache[type]) return ingCache[type];
  let parts;
  switch (type) {
    case 'mango':
      parts = [[new RoundedBoxGeometry(0.3, 0.3, 0.3, 3, 0.07), pm({ color: '#FFA51C', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 })]];
      break;
    case 'flake': {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.06, -0.04, 0), new THREE.Vector3(0.07, -0.03, 0), new THREE.Vector3(0, 0.06, 0)]);
      g.computeVertexNormals();
      parts = [[g, pm({ color: '#C8231A', roughness: 0.5, side: THREE.DoubleSide })]];
      break;
    }
    case 'chilli': {
      const pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.07 * Math.pow(Math.sin(Math.PI * (0.5 * t + 0.02)), 0.8) * (1 - 0.15 * t), -0.24 + 0.48 * t)); }
      pts.push(new THREE.Vector2(0, 0.24));
      const body = new THREE.LatheGeometry(pts, 20);
      const stem = new THREE.CylinderGeometry(0.014, 0.02, 0.09, 8); stem.translate(0, 0.28, 0);
      parts = [[body, pm({ color: '#D11F18', roughness: 0.25, clearcoat: 1 })], [stem, pm({ color: '#3F7A2A', roughness: 0.6 })]];
      break;
    }
    case 'lime': {
      const face = canvasTex(256, 256, (g, w) => {
        g.fillStyle = '#4E9A2E'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
        g.fillStyle = '#F2F7D9'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.45, 0, 7); g.fill();
        for (let i = 0; i < 9; i++) {
          const a0 = (i / 9) * Math.PI * 2 + 0.05, a1 = ((i + 1) / 9) * Math.PI * 2 - 0.05;
          g.fillStyle = '#B9DC5B';
          g.beginPath(); g.moveTo(w / 2, w / 2); g.arc(w / 2, w / 2, w * 0.42, a0, a1); g.closePath(); g.fill();
        }
      });
      const g = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 40);
      const rind = pm({ color: '#4E9A2E', roughness: 0.5 });
      const cap = pm({ map: face, roughness: 0.3, clearcoat: 0.8 });
      parts = [[g, [rind, cap, cap]]];
      break;
    }
    case 'strawberry': {
      const pts = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(0.2 * Math.pow(Math.sin(Math.PI * t * 0.94), 0.75) * (0.62 + 0.38 * t), -0.22 + 0.42 * t)); }
      pts.push(new THREE.Vector2(0, 0.2));
      const g = new THREE.LatheGeometry(pts, 28);
      const tex = canvasTex(256, 256, (c, w, h) => {
        c.fillStyle = '#D8202E'; c.fillRect(0, 0, w, h);
        for (let y = 8; y < h; y += 18) for (let x = (y / 18) % 2 ? 0 : 9; x < w; x += 18) {
          c.fillStyle = '#F5D36A'; c.beginPath(); c.ellipse(x, y, 2.2, 3.4, 0, 0, 7); c.fill();
        }
      });
      const calyx = new THREE.Shape();
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.05 : 0.16; calyx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      const cg = new THREE.ShapeGeometry(calyx); cg.rotateX(-Math.PI / 2); cg.translate(0, 0.19, 0);
      parts = [[g, pm({ map: tex, roughness: 0.3, clearcoat: 0.9 })], [cg, pm({ color: '#3D8A2B', roughness: 0.6, side: THREE.DoubleSide })]];
      break;
    }
    case 'basil':
    case 'leaf': {
      const g = new THREE.ExtrudeGeometry(leafShape(type === 'basil' ? 0.42 : 0.34), { depth: 0.008, bevelEnabled: false, curveSegments: 18 });
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.9 * p.getX(i) * p.getX(i));
      g.computeVertexNormals();
      parts = [[g, pm({ color: type === 'basil' ? '#3C9435' : '#6FB24A', roughness: 0.45, clearcoat: 0.5, side: THREE.DoubleSide })]];
      break;
    }
    case 'coconut': {
      const shell = new THREE.SphereGeometry(0.22, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      const meat = new THREE.SphereGeometry(0.19, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      const rim = new THREE.RingGeometry(0.19, 0.22, 28); rim.rotateX(Math.PI / 2);
      parts = [
        [shell, pm({ color: '#6A4529', roughness: 0.95 })],
        [meat, pm({ color: '#F7F2E6', roughness: 0.6, side: THREE.BackSide })],
        [rim, pm({ color: '#F7F2E6', roughness: 0.6, side: THREE.DoubleSide })],
      ];
      break;
    }
    case 'cocoflake':
      parts = [[new RoundedBoxGeometry(0.2, 0.025, 0.09, 1, 0.01), pm({ color: '#FBF7EE', roughness: 0.7 })]];
      break;
    case 'matcha':
      parts = [[jitter(new THREE.IcosahedronGeometry(0.11, 1), 0.18), pm({ color: '#8DB34F', roughness: 1, flatShading: true })]];
      break;
    case 'blueberry': {
      const g = new THREE.SphereGeometry(0.12, 28, 18); g.scale(1, 0.86, 1);
      const crown = new THREE.TorusGeometry(0.028, 0.012, 6, 12); crown.rotateX(Math.PI / 2); crown.translate(0, 0.1, 0);
      parts = [[g, pm({ color: '#33388A', roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#9FA9DD'), sheenRoughness: 0.5 })], [crown, pm({ color: '#1E1B45', roughness: 0.8 })]];
      break;
    }
    case 'crumb':
      parts = [[jitter(new THREE.DodecahedronGeometry(0.09, 0), 0.3), pm({ color: '#D8A55E', roughness: 0.9, flatShading: true })]];
      break;
    case 'peanut': {
      const g = new THREE.CapsuleGeometry(0.075, 0.13, 6, 14);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.2 * Math.exp(-(y * y) / 0.0018); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      parts = [[g, pm({ color: '#D9A866', roughness: 0.75 })]];
      break;
    }
    case 'chocolate':
      parts = [[new RoundedBoxGeometry(0.28, 0.28, 0.11, 2, 0.025), pm({ color: '#3B2015', roughness: 0.32, clearcoat: 0.6 })]];
      break;
    case 'salt':
      parts = [[new THREE.BoxGeometry(0.07, 0.07, 0.07), pm({ color: '#FFFFFF', roughness: 0.15, clearcoat: 1 })]];
      break;
    default:
      parts = [[new THREE.SphereGeometry(0.1), pm({ color: '#fff' })]];
  }
  ingCache[type] = parts;
  return parts;
}

export function buildIngredient(type) {
  const g = new THREE.Group();
  for (const [geo, mat] of ingredientParts(type)) g.add(new THREE.Mesh(geo, mat));
  g.userData.type = type;
  return g;
}

// ---------- studio lighting shared by main scene + thumbnails ----------
export function addLights(scene) {
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(2.5, 4, 5);
  const rim = new THREE.DirectionalLight('#fff3e0', 1.2);
  rim.position.set(-4, 2, -3);
  const fill = new THREE.HemisphereLight('#ffffff', '#8a7766', 0.7);
  scene.add(key, rim, fill);
}

export const CARD_ROT = new THREE.Euler(0.04, -0.32, -0.05);

// Render a transparent PNG of every flavour's pop for cards, the pack builder and the cart.
export async function renderThumbnails(flavours, envFactory) {
  const w = 420, h = 560;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false);
  r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.environment = envFactory(r);
  addLights(scene);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50);
  cam.position.set(0, 0, 6.2);
  const out = {};
  for (const f of flavours) {
    const pop = buildPop(f);
    pop.rotation.copy(CARD_ROT);
    pop.position.y = -POP.centerY;
    pop.scale.setScalar(1.1);
    scene.add(pop);
    r.render(scene, cam);
    out[f.id] = r.domElement.toDataURL('image/png');
    scene.remove(pop);
  }
  r.dispose();
  r.forceContextLoss();
  return out;
}
