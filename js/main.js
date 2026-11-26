import { FLAVOURS, INSIDE_STEPS, PRICING, EXTRA_JOKES } from './data.js';
import { initStore, addBox, addBundle, flyToCart, toast, setThumbs } from './store.js';
import { initAssistant, setAssistantThumbs } from './assistant.js';
import { initExtras } from './extras.js';
import { Frost } from './frost.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

let stage = null;
let selected = 0;
let thumbs = {};
const qty = Object.fromEntries(FLAVOURS.map((f) => [f.id, 1]));

// ---------- static DOM ----------
function svgThumb(f) {
  const body = 'M18 52a32 32 0 0 1 64 0v58a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10z';
  const dip = f.dip ? `<clipPath id="c"><path d="${body}"/></clipPath><rect clip-path="url(#c)" x="0" ${f.dip.dir > 0 ? 'y="0" height="' + (78 - f.dip.y * 40) + '"' : 'y="' + (78 - f.dip.y * 40) + '" height="80"'} width="100" fill="${f.dip.color}"/>` : '';
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 160"><rect x="44" y="100" width="12" height="54" rx="6" fill="#E4C796"/><path d="${body}" fill="${f.pop}"/>${dip}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

const tempTop = (t) => ((10 - t) / 35) * 100; // thermometer scale: +10° top, −25° bottom

function buildDOM() {
  $('#heroIndex').innerHTML = FLAVOURS.map((f, i) => `<li><button type="button" data-f="${i}" style="--c:${f.pop}"><i>${pad(i + 1)}</i>${f.name}</button></li>`).join('');
  $('#thermoTicks').innerHTML = INSIDE_STEPS.map((s, i) => `<li style="top:${tempTop(s.temp)}%"><button type="button" data-step="${i}"><span>${s.label}</span><b>${s.temp > 0 ? '+' : '−'}${Math.abs(s.temp)}°</b></button></li>`).join('');
  $('#cards').innerHTML = FLAVOURS.map((f, i) => `
    <article class="card" style="--c:${f.card}" data-id="${f.id}" data-f="${i}">
      <canvas class="frost" aria-hidden="true"></canvas>
      <div class="card-top"><span>No.${pad(i + 1)}</span><span class="tag">${f.diet[0]}</span></div>
      <div class="card-media"><img alt="${f.name} pop" draggable="false"></div>
      <div class="label">
        <h3>${f.lines.join('<br>')}</h3>
        <p>Box of 4 · $${PRICING.box} · ${f.kcal} kcal</p>
        <div class="buy">
          <div class="qty"><button type="button" data-d="-1" aria-label="Fewer">−</button><span>1</span><button type="button" data-d="1" aria-label="More">+</button></div>
          <button class="add" type="button">Add</button>
        </div>
      </div>
    </article>`).join('');
  $('#picks').innerHTML = FLAVOURS.map((f) => `
    <button class="pick" type="button" data-id="${f.id}" aria-label="Add ${f.name} to the cooler">
      <span class="tile"><img alt="" draggable="false"><span class="n">0</span></span>
      <span class="l">${f.name.split(' ')[0]}</span>
    </button>`).join('');
}

function fillThumbs(t) {
  thumbs = t;
  $$('.card').forEach((c) => { $('img', c).src = t[c.dataset.id]; });
  $$('.pick').forEach((p) => { $('img', p).src = t[p.dataset.id]; });
  setThumbs(t);
  setAssistantThumbs(t);
  renderCooler();
}

// ---------- hero ----------
const heroName = $('#heroName');
function setHeroName(f) {
  let d = 0;
  heroName.classList.remove('show');
  heroName.innerHTML = f.lines.map((l) => `<span class="ln">${[...l.toUpperCase()].map((c) => `<span class="c" style="transition-delay:${(d += 0.03).toFixed(2)}s">${c}</span>`).join('')}</span>`).join('');
  void heroName.offsetWidth;
  requestAnimationFrame(() => heroName.classList.add('show'));
}

function applyFlavour(i) {
  selected = i;
  const f = FLAVOURS[i];
  const root = document.documentElement.style;
  root.setProperty('--bg', f.bg);
  root.setProperty('--deep', f.deep);
  $('meta[name="theme-color"]').setAttribute('content', f.bg);
  $('#heroNo').textContent = 'No. ' + pad(i + 1);
  $('#heroDiet').textContent = f.diet.join(' · ');
  $('#heroBlurb').textContent = f.blurb;
  $('#heroFacts').innerHTML = `<li><b>${f.kcal}</b> kcal</li><li><b>${f.sugar}g</b> sugar</li><li>${f.fruit ? `<b>${f.fruit}%</b> real fruit` : '<b>0</b> fruit, all tea'}</li>`;
  $('#heroAdd').textContent = `Add a box · $${PRICING.box}`;
  $$('#heroIndex button').forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
  setHeroName(f);
  $$('.card').forEach((c, j) => c.classList.toggle('is-live', !!stage && j === i));
  liveMedia = $(`.card[data-f="${i}"] .card-media`);
  jokeIdx = 0;
  renderInside();
}

const QUIPS = ['Hey! That tickles.', 'Careful, I melt easily.', 'Brrr. Hi there.', 'Psst. Read my stick.', 'Pick me. Pick me.', 'Ow. Cold hands?', "I'm not a toy. I'm a snack."];
let pokeT = null;
function showPoke() {
  const el = $('#poke');
  const p = stage.frontScreen();
  el.textContent = QUIPS[Math.floor(Math.random() * QUIPS.length)];
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  el.classList.add('on');
  clearTimeout(pokeT);
  pokeT = setTimeout(() => el.classList.remove('on'), 1700);
}

// ---------- inside ----------
let curStep = -1, jokeIdx = 0;
function jokePool() { return [FLAVOURS[selected].joke, ...EXTRA_JOKES]; }
function renderJoke(swap) {
  const j = jokePool()[jokeIdx % jokePool().length];
  const el = $('#joke');
  el.innerHTML = `<q>${j[0]}</q><p>${j[1]}</p><div class="jrow"><small>Stick No. ${pad(17 + ((jokeIdx * 37) % 80))}</small><button type="button" id="nextJoke"><svg><use href="#i-spin"/></svg>Another one</button></div>`;
  if (swap) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
}
function renderInside() {
  const f = FLAVOURS[selected];
  $('#insideTitles').innerHTML = INSIDE_STEPS.map((s, i) => `<h2 data-step="${i}">${(s.title || f.lines).join('<br>')}</h2>`).join('');
  $('#insideCaps').innerHTML = INSIDE_STEPS.map((s, i) => `<p data-step="${i}">${(s.cap || [`${f.kcal} kcal. ${f.list.length} ingredients.`, 'All of them pronounceable.']).join('<br>')}</p>`).join('');
  $('#nutri').innerHTML = `<h4>Per pop</h4>
    <div class="row"><span>Calories</span><b>${f.kcal}</b></div>
    <div class="row"><span>Sugar</span><b>${f.sugar}g</b></div>
    <div class="row"><span>Real fruit</span><b>${f.fruit ? f.fruit + '%' : 'n/a, it\'s tea'}</b></div>
    <div class="row"><span>Diet</span><b>${f.diet.join(', ')}</b></div>
    <p class="list">${f.list.join(', ')}. ${f.allergens}</p>`;
  renderJoke(false);
  const s = curStep; curStep = -1; setStep(Math.max(0, s));
}
function setStep(i) {
  if (i === curStep) return;
  curStep = i;
  $$('#insideTitles h2').forEach((h, j) => { h.classList.toggle('on', j === i); h.classList.toggle('past', j < i); });
  $$('#insideCaps p').forEach((p, j) => p.classList.toggle('on', j === i));
  $$('#thermoTicks button').forEach((b, j) => b.classList.toggle('on', j === i));
  $('#nutri').classList.toggle('on', i === 1);
  $('#joke').classList.toggle('on', i === 2);
  $('#burstHint').classList.toggle('on', i === 3);
}
const HOLD = 0.62;
function setTemp(s) {
  const temps = INSIDE_STEPS.map((x) => x.temp);
  const i0 = Math.min(3, Math.floor(s)), fr = s - i0;
  const t = i0 < 3 && fr > HOLD ? lerp(temps[i0], temps[i0 + 1], (fr - HOLD) / (1 - HOLD)) : temps[i0];
  const r = Math.round(t);
  $('#insideTemp').textContent = (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + '°';
  $('#thermoFill').style.height = (((t + 25) / 35) * 100).toFixed(1) + '%';
  const k = clamp((4 - t) / 26);
  $('#thermo').style.setProperty('--merc', `rgb(${Math.round(lerp(255, 120, k))},${Math.round(lerp(107, 205, k))},${Math.round(lerp(74, 255, k))})`);
}

// ---------- shop: frosted doors ----------
let doorFrosts = [];
function initDoors() {
  doorFrosts = $$('.card .frost').map((c) => new Frost(c, { brush: 30, refog: 0.22, alpha: 0.8, tint: [238, 246, 249], crystals: 1.4 }));
  $$('.card').forEach((card, i) => {
    const fr = doorFrosts[i];
    card.addEventListener('pointermove', (e) => fr.wipe(e.clientX, e.clientY));
    card.addEventListener('pointerleave', () => fr.lift());
    card.addEventListener('pointerup', () => fr.lift());
  });
}

// ---------- build: cooler ----------
let crate = [];
function renderCooler() {
  $('#crate').innerHTML = [0, 1, 2].map((i) => {
    const id = crate[i];
    const f = FLAVOURS.find((x) => x.id === id);
    return `<div class="well ${id ? 'full' : ''}">${id ? `<img src="${thumbs[id] || ''}" alt="${f.name}"><button class="rm" type="button" data-rm="${i}" aria-label="Take ${f.name} out"><svg><use href="#i-x"/></svg></button>` : `Slot ${i + 1}`}</div>`;
  }).join('');
  $$('.pick').forEach((p) => {
    const n = crate.filter((x) => x === p.dataset.id).length;
    const b = $('.n', p); b.textContent = n; b.classList.toggle('has', n > 0);
  });
  const left = PRICING.bundleSize - crate.length;
  const cta = $('#buildCta');
  cta.disabled = left > 0;
  cta.innerHTML = left > 0
    ? `${left} more to go <span class="m">$${PRICING.bundlePrice.toFixed(2)}</span>`
    : `Add the cooler <s>$${(PRICING.box * 3).toFixed(2)}</s> <span class="m">$${PRICING.bundlePrice.toFixed(2)}</span>`;
  $('#cooler').classList.toggle('closed', left === 0);
  $('#coolerTag').textContent = left === 3 ? 'Drop pops here' : left > 0 ? `${left} more and the lid shuts` : 'Sealed. Ready to ship.';
}
function addToCooler(id) {
  if (crate.length >= PRICING.bundleSize) { toast('Cooler is full. Take one out to swap.'); return false; }
  crate.push(id);
  renderCooler();
  return true;
}
function initDragDrop() {
  const cooler = $('#cooler');
  let drag = null;
  const overCooler = (x, y) => { const r = cooler.getBoundingClientRect(); return x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20; };
  $('#picks').addEventListener('pointerdown', (e) => {
    const p = e.target.closest('.pick');
    if (!p) return;
    drag = { p, id: p.dataset.id, x: e.clientX, y: e.clientY, ghost: null };
    try { p.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  $('#picks').addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      drag.ghost = new Image();
      drag.ghost.src = thumbs[drag.id];
      drag.ghost.className = 'ghost-drag';
      document.body.appendChild(drag.ghost);
    }
    if (drag.ghost) {
      drag.ghost.style.left = e.clientX + 'px';
      drag.ghost.style.top = e.clientY + 'px';
      cooler.classList.toggle('over', overCooler(e.clientX, e.clientY));
    }
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    cooler.classList.remove('over');
    if (!d.ghost) { addToCooler(d.id); return; } // a plain tap
    const hit = e.type === 'pointerup' && overCooler(e.clientX, e.clientY);
    if (hit) { addToCooler(d.id); d.ghost.remove(); return; }
    const r = d.p.getBoundingClientRect();
    d.ghost.animate([{ left: d.ghost.style.left, top: d.ghost.style.top }, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', opacity: 0.3 }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => d.ghost.remove();
  };
  $('#picks').addEventListener('pointerup', end);
  $('#picks').addEventListener('pointercancel', end);
  $('#picks').addEventListener('click', (e) => e.preventDefault());
  $('#picks').addEventListener('keydown', (e) => {
    const p = e.target.closest('.pick');
    if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); addToCooler(p.dataset.id); }
  });
  $('#crate').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (!rm) return;
    crate.splice(+rm.dataset.rm, 1);
    renderCooler();
  });
  $('#buildCta').addEventListener('click', () => {
    if (crate.length < PRICING.bundleSize) return;
    addBundle(crate);
    flyToCart($('#cooler .cooler-body'), thumbs[crate[1]]);
    toast('Cooler packed and added. Excellent taste.');
    crate = [];
    setTimeout(renderCooler, 700);
  });
}

// ---------- nav ----------
const sections = ['flavours', 'inside', 'shop', 'build'].map((id) => document.getElementById(id));
let activeSec = '';
function updateNav(y) {
  let cur = 'flavours';
  for (const s of sections) if (s.offsetTop <= y + innerHeight * 0.45) cur = s.id;
  if (cur !== activeSec) {
    activeSec = cur;
    $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.sec === cur));
  }
  const nav = $('#nav'), b = $('#build'), foot = $('.foot');
  nav.classList.toggle('solid', y + 40 >= shopEl.offsetTop);
  nav.classList.toggle('on-build', y + 40 >= b.offsetTop);
  nav.classList.toggle('on-dark', y + 40 >= foot.offsetTop);
}
function goTo(id, extra = 0) {
  const el = document.getElementById(id);
  if (el) scrollTo({ top: el.offsetTop + extra, behavior: reduced ? 'auto' : 'smooth' });
}

// ---------- main loop ----------
const insideEl = $('#inside'), shopEl = $('#shop'), cardsEl = $('#cards');
let liveMedia = null;
let lastQ = 0;
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const y = scrollY;
  const insideTop = insideEl.offsetTop, insideH = insideEl.offsetHeight;
  const shopTop = shopEl.offsetTop, shopBottom = shopTop + shopEl.offsetHeight;
  if (stage && y <= shopBottom) {
    const cardRect = liveMedia ? liveMedia.getBoundingClientRect() : null;
    const st = stage.update(dt, { y, insideTop, insideH, cardRect });
    setStep(st.step);
    if (st.ip > 0 && st.ip < 1) setTemp(st.s);
    if (st.q > 0.02 && lastQ <= 0.02 && cardsEl.scrollWidth > cardsEl.clientWidth + 4) {
      const c = liveMedia.closest('.card');
      cardsEl.scrollTo({ left: c.offsetLeft - (cardsEl.clientWidth - c.clientWidth) / 2, behavior: 'smooth' });
    }
    lastQ = st.q;
  } else if (!stage) {
    const ip = clamp((y - insideTop) / (insideH - innerHeight));
    setStep(Math.min(3, Math.floor(ip * 4 + 0.38)));
    setTemp(ip * 4);
  }
  if (y + innerHeight > shopTop && y < shopBottom) doorFrosts.forEach((f) => f.tick(dt));
  updateNav(y);
  requestAnimationFrame(loop);
}

// ---------- intro: wipe the frosted glass ----------
let introDone = false, introFrost = null;
function startIntro() {
  if (reduced) { finishIntro(); return; }
  const c = $('#introFrost');
  introFrost = new Frost(c, {
    brush: 64, alpha: 0.94, tint: [232, 242, 246], crystals: 1.2,
    etch: (g, w, h) => {
      g.globalCompositeOperation = 'destination-out';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(0,0,0,0.42)';
      const size = Math.min(w * 0.17, h * 0.3);
      g.font = `800 ${size}px "Bricolage Grotesque", system-ui, sans-serif`;
      g.fillText('STICKLER', w / 2, h * 0.44);
      g.font = `500 ${Math.max(12, size * 0.09)}px "DM Mono", monospace`;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillText('FROZEN POPS WITH A SENSE OF HUMOUR', w / 2, h * 0.44 + size * 0.62);
      g.globalCompositeOperation = 'source-over';
    },
  });
  const intro = $('#intro');
  intro.classList.add('ready');
  let touched = false;
  const wipe = (e) => {
    introFrost.wipe(e.clientX, e.clientY);
    if (!touched) { touched = true; $('#introHint').classList.add('gone'); }
  };
  intro.addEventListener('pointermove', wipe);
  intro.addEventListener('pointerdown', wipe);
  intro.addEventListener('pointerleave', () => introFrost.lift());
  const auto = setTimeout(() => { if (!touched) finishIntro(); }, 4200);
  const check = setInterval(() => { if (touched && introFrost.cleared() > 0.36) finishIntro(); }, 300);
  setTimeout(finishIntro, 11000);
  finishIntro.cleanup = () => { clearTimeout(auto); clearInterval(check); };
}
function finishIntro() {
  if (introDone) return;
  introDone = true;
  finishIntro.cleanup?.();
  $('#intro').classList.add('melt');
  document.body.classList.remove('is-intro');
  setTimeout(() => $('#intro').remove(), 1300);
  setHeroName(FLAVOURS[selected]);
  startAutoplay();
}

// ---------- auto spin ----------
let auto = !reduced, autoT = null;
function startAutoplay() {
  clearInterval(autoT);
  if (!auto) return;
  autoT = setInterval(() => {
    if (scrollY > 40 || document.hidden || document.body.classList.contains('lock') || $('#ask').classList.contains('open') || heroDrag) return;
    next(1);
  }, 3600);
}
function setAuto(v) {
  auto = v;
  const b = $('#spinToggle');
  b.setAttribute('aria-pressed', String(v));
  b.setAttribute('aria-label', v ? 'Pause auto spin' : 'Resume auto spin');
  $('use', b).setAttribute('href', v ? '#i-pause' : '#i-play');
  startAutoplay();
}
function next(dir) { if (stage) stage.step(dir); else applyFlavour((selected + dir + FLAVOURS.length) % FLAVOURS.length); }
function choose(i) { if (stage) stage.selectFlavour(i); else applyFlavour(i); }

// ---------- hero drag / tap ----------
let heroDrag = null;
const hero = $('#flavours');
const ignoreHero = (t) => t.closest('.hero-info, .hero-index, .hero-hint, button, a');
hero.addEventListener('pointerdown', (e) => {
  if (!stage || ignoreHero(e.target) || scrollY > 40) return;
  heroDrag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  stage.dragStart(e.clientX);
});
addEventListener('pointermove', (e) => {
  if (stage) stage.setPointer(e.clientX, e.clientY);
  if (!heroDrag || e.pointerId !== heroDrag.id) return;
  if (!heroDrag.moved && Math.abs(e.clientX - heroDrag.x) > 7) { heroDrag.moved = true; hero.classList.add('dragging'); setAuto(false); }
  if (heroDrag.moved) stage.dragMove(e.clientX);
});
const endHeroDrag = (e) => {
  if (!heroDrag) return;
  const d = heroDrag; heroDrag = null;
  hero.classList.remove('dragging');
  if (d.moved || e.type === 'pointercancel') { stage.dragEnd(); return; }
  stage.drag = null; // a tap, not a drag
  const r = stage.tap(e.clientX, e.clientY);
  if (r === 'front') showPoke();
  if (r) setAuto(false);
};
addEventListener('pointerup', endHeroDrag);
addEventListener('pointercancel', endHeroDrag);
hero.addEventListener('pointermove', (e) => {
  if (!stage || heroDrag || scrollY > 40 || ignoreHero(e.target)) return;
  hero.style.cursor = stage.pick(e.clientX, e.clientY) >= 0 ? 'pointer' : '';
});

// ---------- boot ----------
async function boot() {
  buildDOM();
  initStore({ onGoShop: () => goTo('shop') });
  initExtras();
  initAssistant({
    thumbs,
    onShow: (id) => {
      const i = FLAVOURS.findIndex((f) => f.id === id);
      scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(() => choose(i), 300);
      setAuto(false);
    },
  });
  try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]); } catch { /* ignore */ }
  startIntro();
  initDoors();
  initDragDrop();

  try {
    const { Stage, envFactory } = await import('./scene.js');
    const { renderThumbnails } = await import('./pop3d.js');
    stage = new Stage($('#gl'), FLAVOURS, { onSelect: (i) => applyFlavour(i) });
    fillThumbs(await renderThumbnails(FLAVOURS, envFactory));
    stage.reveal();
  } catch (err) {
    console.warn('WebGL unavailable, using flat fallback.', err);
    stage = null;
    document.documentElement.classList.add('no-webgl');
    fillThumbs(Object.fromEntries(FLAVOURS.map((f) => [f.id, svgThumb(f)])));
  }
  applyFlavour(0);
  setTemp(0);
  requestAnimationFrame(loop);
}

// ---------- events ----------
$('#skipIntro').addEventListener('click', finishIntro);
$('#spinToggle').addEventListener('click', () => setAuto(!auto));
$('#heroIndex').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { choose(+b.dataset.f); setAuto(false); } });
$('#heroAdd').addEventListener('click', (e) => {
  const f = FLAVOURS[selected];
  addBox(f.id);
  flyToCart(e.currentTarget, thumbs[f.id]);
  toast(`${f.name} box added.`);
});
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea,select') || scrollY > innerHeight * 0.5 || document.body.classList.contains('lock')) return;
  if (e.key === 'ArrowRight') { next(1); setAuto(false); }
  if (e.key === 'ArrowLeft') { next(-1); setAuto(false); }
});

$('#thermoTicks').addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (!b) return;
  const span = insideEl.offsetHeight - innerHeight;
  scrollTo({ top: insideEl.offsetTop + span * ((+b.dataset.step + 0.3) / 4), behavior: reduced ? 'auto' : 'smooth' });
});
$('#joke').addEventListener('click', (e) => {
  if (!e.target.closest('#nextJoke')) return;
  jokeIdx++;
  renderJoke(true);
});

$('#cards').addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (!card) return;
  const id = card.dataset.id;
  const step = e.target.closest('[data-d]');
  if (step) {
    qty[id] = Math.max(1, Math.min(9, qty[id] + +step.dataset.d));
    $('.qty span', card).textContent = qty[id];
    return;
  }
  if (e.target.closest('.add')) {
    addBox(id, qty[id]);
    flyToCart($('.card-media', card), thumbs[id]);
    toast(`${qty[id]} × ${FLAVOURS[+card.dataset.f].name} added.`);
    qty[id] = 1;
    $('.qty span', card).textContent = 1;
  }
});

$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1);
  if (!id) { e.preventDefault(); return; }
  if (document.getElementById(id)) { e.preventDefault(); goTo(id); }
}));
$$('[data-toast]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); toast(el.dataset.toast); }));

addEventListener('resize', () => { doorFrosts.forEach((f) => f.resize()); activeSec = ''; });

boot();
