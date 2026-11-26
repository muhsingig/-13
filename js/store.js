// Cart, promo code, first-dibs signup. State lives in localStorage on this device only.
import { FLAVOURS, PRICING, PROMOS } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const money = (n) => '$' + n.toFixed(2);
const byId = Object.fromEntries(FLAVOURS.map((f) => [f.id, f]));
const KEY = 'stickler.cart.v1';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { lines: [], promo: null }; } catch { return { lines: [], promo: null }; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } }

const state = load();
let thumbs = {};
export const setThumbs = (t) => { thumbs = t; render(); };

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('on'), 2600);
}

export function addBox(id, qty = 1) {
  const key = 'box:' + id;
  const line = state.lines.find((l) => l.key === key);
  if (line) line.qty += qty; else state.lines.push({ key, kind: 'box', ids: [id], qty });
  save(); render();
}
export function addBundle(ids) {
  const key = 'set:' + [...ids].sort().join('+');
  const line = state.lines.find((l) => l.key === key);
  if (line) line.qty += 1; else state.lines.push({ key, kind: 'set', ids: [...ids], qty: 1 });
  save(); render();
}
export function applyPromo(code) {
  const c = (code || '').trim().toUpperCase();
  if (!PROMOS[c]) return false;
  state.promo = c;
  save(); render();
  return PROMOS[c];
}

const unit = (l) => (l.kind === 'set' ? PRICING.bundlePrice : PRICING.box);
export function totals() {
  const sub = state.lines.reduce((s, l) => s + unit(l) * l.qty, 0);
  const disc = state.promo && PROMOS[state.promo] ? Math.round(sub * PROMOS[state.promo]) / 100 : 0;
  const count = state.lines.reduce((s, l) => s + l.qty, 0);
  return { sub, disc, total: sub - disc, count };
}

function lineHTML(l, i) {
  const f = byId[l.ids[0]];
  const isSet = l.kind === 'set';
  const title = isSet ? 'Cooler of 3' : f.name;
  const sub = isSet ? l.ids.map((id) => byId[id].name.split(' ')[0]).join(' · ') : 'Box of 4 pops';
  const imgs = (isSet ? l.ids : [l.ids[0]]).map((id) => (thumbs[id] ? `<img src="${thumbs[id]}" alt="">` : '')).join('');
  return `<div class="line">
    <div class="th ${isSet ? 'multi' : ''}" style="--c:${isSet ? '#E9DECF' : f.card}">${imgs}</div>
    <div><h5>${title}</h5><small>${sub}</small>
      <div class="qty"><button type="button" data-q="${i}" data-d="-1" aria-label="One less">−</button><span>${l.qty}</span><button type="button" data-q="${i}" data-d="1" aria-label="One more">+</button></div>
    </div>
    <div class="amt">${money(unit(l) * l.qty)}<button type="button" data-rm="${i}">Remove</button></div>
  </div>`;
}

export function render() {
  const { sub, disc, total, count } = totals();
  const cc = $('#cartCount');
  cc.textContent = count;
  cc.classList.toggle('has', count > 0);

  const left = PRICING.freeShipping - (sub - disc);
  $('#shipMsg').innerHTML = count === 0
    ? `Free dry-ice shipping over <b>${money(PRICING.freeShipping)}</b>.`
    : left > 0 ? `You're <b>${money(left)}</b> away from free shipping.` : `<b>Free shipping unlocked.</b> The ice is on us.`;
  $('#shipBar').style.width = Math.min(100, ((sub - disc) / PRICING.freeShipping) * 100) + '%';

  $('#lines').innerHTML = state.lines.length
    ? state.lines.map(lineHTML).join('')
    : `<div class="empty"><b>Freezer's empty</b><p>That's a sad freezer. Let's fix it.</p><button class="btn-ink" type="button" data-go-shop>Pick some pops</button></div>`;

  const ship = count === 0 ? 0 : left > 0 ? 9 : 0;
  $('#sum').innerHTML = count === 0 ? '' : `
    <div><span>Subtotal</span><span>${money(sub)}</span></div>
    ${disc ? `<div class="disc"><span>${state.promo} (−${PROMOS[state.promo]}%)</span><span>−${money(disc)}</span></div>` : ''}
    <div><span>Dry-ice shipping</span><span>${ship ? money(ship) : 'Free'}</span></div>
    <div class="tot"><span>Total</span><span>${money(total + ship)}</span></div>`;
  $('#checkout').disabled = count === 0;
  $('#codeInput').placeholder = state.promo ? `${state.promo} applied` : 'Promo code';
}

// ---------- drawer + modals ----------
let lastFocus = null;
export function openDrawer() {
  lastFocus = document.activeElement;
  $('#drawer').classList.add('on');
  $('#drawer').setAttribute('aria-hidden', 'false');
  $('#scrim').classList.add('on');
  document.body.classList.add('lock');
  setTimeout(() => $('#drawer [data-close]').focus(), 50);
}
export function closeDrawer() {
  $('#drawer').classList.remove('on');
  $('#drawer').setAttribute('aria-hidden', 'true');
  $('#scrim').classList.remove('on');
  document.body.classList.remove('lock');
  lastFocus?.focus?.();
}
export function openModal(id) {
  lastFocus = document.activeElement;
  const m = $('#' + id);
  m.setAttribute('aria-hidden', 'false');
  document.body.classList.add('lock');
  setTimeout(() => (m.querySelector('input') || m.querySelector('[data-close]')).focus(), 60);
}
export function closeModals() {
  document.querySelectorAll('.modal[aria-hidden="false"]').forEach((m) => m.setAttribute('aria-hidden', 'true'));
  if (!$('#drawer').classList.contains('on')) document.body.classList.remove('lock');
  lastFocus?.focus?.();
}

export function initStore({ onGoShop } = {}) {
  render();
  $('#cartBtn').addEventListener('click', openDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  $('#drawer [data-close]').addEventListener('click', closeDrawer);
  $('#lines').addEventListener('click', (e) => {
    const q = e.target.closest('[data-q]'), rm = e.target.closest('[data-rm]');
    if (q) {
      const l = state.lines[+q.dataset.q];
      l.qty += +q.dataset.d;
      if (l.qty <= 0) state.lines.splice(+q.dataset.q, 1);
      save(); render();
    } else if (rm) {
      state.lines.splice(+rm.dataset.rm, 1);
      save(); render();
    } else if (e.target.closest('[data-go-shop]')) {
      closeDrawer();
      onGoShop?.();
    }
  });
  $('#codeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#codeInput').value;
    if (!v.trim()) return;
    const pct = applyPromo(v);
    if (pct) { $('#codeInput').value = ''; toast(`${pct}% off applied. Nice.`); }
    else toast("That code didn't stick. Pull a lucky stick for one.");
  });
  $('#checkout').addEventListener('click', () => toast('This is a concept store, so checkout is switched off. Your pops are imaginary but delicious.'));

  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModals(); });
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeModals();
    if ($('#drawer').classList.contains('on')) closeDrawer();
  });
}

// ---------- fly to cart ----------
export function flyToCart(fromEl, src) {
  const cart = $('#cartBtn');
  if (!src || !fromEl) { cart.classList.remove('bump'); void cart.offsetWidth; cart.classList.add('bump'); return; }
  const a = fromEl.getBoundingClientRect(), b = cart.getBoundingClientRect();
  const img = new Image();
  img.src = src;
  img.className = 'fly';
  const w = Math.min(a.width, 160), h = w * 4 / 3;
  Object.assign(img.style, { left: a.left + a.width / 2 - w / 2 + 'px', top: a.top + a.height / 2 - h / 2 + 'px', width: w + 'px', height: h + 'px' });
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = img.animate([
    { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 120}px) scale(.6) rotate(-25deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(-50deg)`, opacity: 0.6 },
  ], { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' });
  anim.onfinish = () => { img.remove(); cart.classList.remove('bump'); void cart.offsetWidth; cart.classList.add('bump'); };
}
