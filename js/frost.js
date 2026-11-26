// Wipeable frost on a 2D canvas: used for the intro glass and the shop freezer doors.
const rand = (a, b) => a + Math.random() * (b - a);

function pattern(w, h, { tint = [236, 245, 249], alpha = 0.9, crystals = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const [r, gg, b] = tint;
  // base fog, thicker at the edges
  g.fillStyle = `rgba(${r},${gg},${b},${alpha})`;
  g.fillRect(0, 0, w, h);
  const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  edge.addColorStop(0, 'rgba(255,255,255,0)');
  edge.addColorStop(1, 'rgba(255,255,255,0.55)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  // ice crystals: branching strokes
  const n = Math.round(((w * h) / 9000) * crystals);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rand(0, w), y = rand(0, h), a = rand(0, Math.PI * 2);
    const len = rand(14, 70), steps = 5;
    g.strokeStyle = `rgba(255,255,255,${rand(0.25, 0.7)})`;
    g.lineWidth = rand(0.6, 1.6);
    for (let s = 0; s < steps; s++) {
      const nx = x + Math.cos(a) * (len / steps), ny = y + Math.sin(a) * (len / steps);
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      const ba = a + (Math.random() < 0.5 ? 1 : -1) * rand(0.5, 1.1), bl = len / steps * rand(0.6, 1.4);
      g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(ba) * bl, ny + Math.sin(ba) * bl); g.stroke();
      x = nx; y = ny; a += rand(-0.25, 0.25);
    }
  }
  // speckle
  for (let i = 0; i < (w * h) / 220; i++) {
    g.fillStyle = `rgba(255,255,255,${rand(0.1, 0.5)})`;
    g.fillRect(rand(0, w), rand(0, h), rand(0.6, 2), rand(0.6, 2));
  }
  return c;
}

export class Frost {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.opts = { brush: 46, refog: 0, ...opts };
    this.last = null;
    this.resize();
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    if (w === this.c.width && h === this.c.height && this.pat) return;
    this.c.width = w; this.c.height = h;
    this.dpr = dpr;
    this.pat = pattern(w, h, this.opts);
    this.fill();
  }
  fill() {
    this.g.globalCompositeOperation = 'source-over';
    this.g.globalAlpha = 1;
    this.g.clearRect(0, 0, this.c.width, this.c.height);
    this.g.drawImage(this.pat, 0, 0);
    if (this.opts.etch) this.opts.etch(this.g, this.c.width, this.c.height, this.dpr);
  }
  stamp(x, y, r) {
    const g = this.g;
    const grad = g.createRadialGradient(x, y, r * 0.25, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,0.95)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // clientX/clientY in page pixels
  wipe(clientX, clientY) {
    const rect = this.c.getBoundingClientRect();
    const x = (clientX - rect.left) * this.dpr, y = (clientY - rect.top) * this.dpr;
    const r = this.opts.brush * this.dpr;
    this.g.globalCompositeOperation = 'destination-out';
    this.g.globalAlpha = 1;
    const p = this.last;
    if (p && Math.hypot(x - p.x, y - p.y) < r * 6) {
      const d = Math.hypot(x - p.x, y - p.y), n = Math.ceil(d / (r * 0.3));
      for (let i = 1; i <= n; i++) this.stamp(p.x + ((x - p.x) * i) / n, p.y + ((y - p.y) * i) / n, r);
    } else this.stamp(x, y, r);
    this.last = { x, y };
    this.wiped = true;
  }
  lift() { this.last = null; }
  // slowly fog back over
  tick(dt) {
    if (!this.opts.refog || !this.wiped) return;
    this.g.globalCompositeOperation = 'source-over';
    this.g.globalAlpha = Math.min(1, this.opts.refog * dt);
    this.g.drawImage(this.pat, 0, 0);
    this.g.globalAlpha = 1;
  }
  // share of the surface wiped clear (sampled on a tiny copy)
  cleared() {
    const s = document.createElement('canvas');
    s.width = 40; s.height = 24;
    const g = s.getContext('2d');
    g.drawImage(this.c, 0, 0, 40, 24);
    const d = g.getImageData(0, 0, 40, 24).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 90) n++;
    return n / (40 * 24);
  }
}
