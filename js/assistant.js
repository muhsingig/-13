// "Freezer-bot": a scripted shopping assistant (keyword rules, no network calls).
import { FLAVOURS, PRICING, SHIPPING_COPY } from './data.js';
import { addBox, addBundle, flyToCart, toast } from './store.js';

const $ = (s) => document.querySelector(s);
let thumbs = {};
let onShow = () => {};
const CHIPS = ['Something fruity', 'Something creamy', 'Lowest sugar', 'Build me a set', 'Tell me a joke', 'Shipping?'];

const has = (t, ...words) => words.some((w) => t.includes(w));
const byWord = (t) => FLAVOURS.filter((f) => [f.name.toLowerCase(), ...f.name.toLowerCase().split(' '), ...f.tags].some((w) => w.length > 3 && t.includes(w)));

function reply(raw) {
  const t = ' ' + raw.toLowerCase() + ' ';
  const vegan = FLAVOURS.filter((f) => f.diet.includes('Vegan'));

  if (has(t, 'joke', 'funny', 'laugh', 'stick')) {
    const f = FLAVOURS[Math.floor(Math.random() * FLAVOURS.length)];
    return { text: `From a ${f.name} stick: "${f.joke[0]}" ... ${f.joke[1]}`, recs: [f] };
  }
  if (has(t, 'ship', 'deliver', 'melt', 'dry ice', 'arrive', 'shipping')) {
    return { text: `${SHIPPING_COPY} Free shipping over $${PRICING.freeShipping}; otherwise it's $9.` };
  }
  if (has(t, 'allerg', 'nut free', 'nut-free', 'dairy', 'milk', 'gluten', 'lactose')) {
    const lines = FLAVOURS.map((f) => `${f.name}: ${f.allergens}`).join(' ');
    return { text: `Here's the short version. ${lines} Dairy-free picks below.`, recs: vegan };
  }
  if (has(t, 'vegan', 'plant')) return { text: 'These three are fully plant-based:', recs: vegan };
  if (has(t, 'sugar', 'healthy', 'calorie', 'kcal', 'light', 'diet')) {
    const s = [...FLAVOURS].sort((a, b) => a.sugar - b.sugar).slice(0, 2);
    return { text: `Lowest sugar: ${s[0].name} (${s[0].sugar}g) and ${s[1].name} (${s[1].sugar}g). Lightest overall is Strawberry Basil at 70 kcal.`, recs: s };
  }
  if (has(t, 'caffeine', 'coffee', 'energy', 'tea')) {
    const f = FLAVOURS.find((x) => x.id === 'coconut-matcha');
    return { text: 'Coconut Matcha has about 25mg of caffeine, roughly a quarter of a coffee. Good for a 3pm slump.', recs: [f] };
  }
  if (has(t, 'build', 'set', 'bundle', 'mix', 'variety', 'one of each', 'all', 'gift', 'party')) {
    const ids = ['mango-chilli', 'strawberry-basil', 'peanut-fudge'];
    return { text: `A good spread is one fruity, one fresh, one rich. Three boxes for $${PRICING.bundlePrice} instead of $${PRICING.box * 3}. Want this set?`, set: ids };
  }
  if (has(t, 'price', 'cost', 'how much', 'cheap', 'deal', 'discount', 'code', 'coupon')) {
    return { text: `Boxes of four are $${PRICING.box}. Any three boxes are $${PRICING.bundlePrice}. First order? Code ${PRICING.promoCode} takes ${PRICING.promoPct}% off.` };
  }
  if (has(t, 'fruit', 'fresh', 'summer', 'refresh', 'sour', 'tangy')) {
    return { text: 'Fruit-forward and refreshing, these two:', recs: FLAVOURS.filter((f) => ['mango-chilli', 'strawberry-basil'].includes(f.id)) };
  }
  if (has(t, 'cream', 'rich', 'indulg', 'dessert', 'chocolate', 'sweet tooth', 'treat')) {
    return { text: 'Richer, more dessert-y options:', recs: FLAVOURS.filter((f) => ['blueberry-cheesecake', 'peanut-fudge', 'coconut-matcha'].includes(f.id)) };
  }
  if (has(t, 'spicy', 'spice', 'hot', 'chilli', 'chili', 'kick')) {
    return { text: 'Only one has a kick, and it is a gentle one:', recs: [FLAVOURS[0]] };
  }
  const named = byWord(t);
  if (named.length) {
    const f = named[0];
    return { text: `${f.name}: ${f.blurb} ${f.kcal} kcal, ${f.sugar}g sugar. ${f.allergens}`, recs: [f] };
  }
  if (has(t, 'hi ', 'hey', 'hello', 'yo ')) return { text: "Hey! Tell me what you're in the mood for: fruity, creamy, low sugar, spicy. Or ask me for a joke." };
  return { text: "I'm a fairly simple freezer-bot. Try asking about a flavour, allergens, sugar, shipping or a mixed set." };
}

function recHTML(f) {
  return `<div class="rec" style="--c:${f.card}">
    <div class="th">${thumbs[f.id] ? `<img src="${thumbs[f.id]}" alt="">` : ''}</div>
    <div><b>${f.name}</b><small>${f.kcal} kcal · ${f.diet[0]} · $${PRICING.box}/box</small>
    <button type="button" data-add="${f.id}">Add a box</button><button class="ghost" type="button" data-show="${f.id}">Show me</button></div>
  </div>`;
}

function push(html) {
  const log = $('#askLog');
  log.insertAdjacentHTML('beforeend', html);
  log.scrollTop = log.scrollHeight;
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ask(q) {
  push(`<div class="msg me">${esc(q)}</div>`);
  push('<div class="msg bot typing" id="typing"><i></i><i></i><i></i></div>');
  setTimeout(() => {
    $('#typing')?.remove();
    const r = reply(q);
    push(`<div class="msg bot">${esc(r.text)}</div>`);
    (r.recs || []).forEach((f) => push(recHTML(f)));
    if (r.set) {
      push(`<div class="rec" style="--c:#E9DECF"><div class="th">${r.set.map((id) => (thumbs[id] ? `<img src="${thumbs[id]}" alt="" style="inset:auto;width:44%;left:${r.set.indexOf(id) * 28}%;top:8%;height:110%">` : '')).join('')}</div>
        <div><b>Cooler of 3</b><small>${r.set.map((id) => FLAVOURS.find((f) => f.id === id).name.split(' ')[0]).join(' · ')} · $${PRICING.bundlePrice}</small>
        <button type="button" data-set="${r.set.join(',')}">Add this set</button></div></div>`);
    }
  }, 550);
}

export function initAssistant(opts) {
  thumbs = opts.thumbs || {};
  onShow = opts.onShow || onShow;
  const root = $('#ask'), panel = $('#askPanel');
  const open = (v) => {
    root.classList.toggle('open', v);
    panel.setAttribute('aria-hidden', String(!v));
    if (v) setTimeout(() => $('#askInput').focus(), 80);
  };
  $('#askToggle').addEventListener('click', () => open(true));
  $('#askClose').addEventListener('click', () => open(false));
  $('#askChips').innerHTML = CHIPS.map((c) => `<button type="button">${c}</button>`).join('');
  $('#askChips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
  $('#askForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#askInput').value.trim();
    if (!v) return;
    $('#askInput').value = '';
    ask(v);
  });
  $('#askLog').addEventListener('click', (e) => {
    const a = e.target.closest('[data-add]'), s = e.target.closest('[data-set]'), sh = e.target.closest('[data-show]');
    if (a) { addBox(a.dataset.add); flyToCart(a.closest('.rec').querySelector('.th'), thumbs[a.dataset.add]); toast('Box added.'); }
    if (s) { const ids = s.dataset.set.split(','); addBundle(ids); flyToCart(s.closest('.rec').querySelector('.th'), thumbs[ids[0]]); toast('Cooler added.'); }
    if (sh) { open(false); onShow(sh.dataset.show); }
  });
  push(`<div class="msg bot">Hi, I'm the Stickler freezer-bot. I can match you with a flavour, check allergens, or put a mixed set together. What are you in the mood for?</div>`);

  document.querySelectorAll('[data-ask]').forEach((el) => el.addEventListener('click', (e) => {
    e.preventDefault();
    open(true);
    ask(el.dataset.ask);
  }));
}

export function setAssistantThumbs(t) { thumbs = t; }
