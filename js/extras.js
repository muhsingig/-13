// Nav extras: the Lucky Stick pull game and the "vote for flavour No. 6" poll.
import { LUCKY_STICKS, VOTE } from './data.js';
import { applyPromo, toast, openModal, closeModals } from './store.js';

const $ = (s) => document.querySelector(s);
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

function initLucky() {
  const cup = $('#cup');
  const order = [...LUCKY_STICKS].sort(() => Math.random() - 0.5);
  cup.innerHTML = order.map((s, i) => `<button class="lstick" type="button" data-i="${i}" aria-label="Pull stick ${i + 1}"><span>${s.pct}% OFF</span></button>`).join('');
  let prize = null;

  const show = (p, i) => {
    prize = p;
    [...cup.children].forEach((b, j) => {
      b.disabled = true;
      b.classList.toggle('pulled', j === i);
      b.classList.toggle('dim', j !== i);
    });
    $('#luckyCopy').textContent = `${p.line} Your stick says ${p.pct}% off.`;
    $('#luckyCode').textContent = p.code;
    $('#luckyResult').hidden = false;
  };

  const saved = read('stickler.lucky');
  if (saved) {
    const i = order.findIndex((s) => s.code === saved);
    if (i >= 0) show(order[i], i);
  }
  cup.addEventListener('click', (e) => {
    const b = e.target.closest('.lstick');
    if (!b || prize) return;
    const i = +b.dataset.i;
    write('stickler.lucky', order[i].code);
    show(order[i], i);
  });
  $('#copyCode').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(prize.code); toast('Code copied.'); } catch { toast('Code: ' + prize.code); }
  });
  $('#applyLucky').addEventListener('click', () => {
    applyPromo(prize.code);
    closeModals();
    toast(`${prize.pct}% off is on your cart.`);
  });
  $('#luckyBtn').addEventListener('click', () => openModal('luckyModal'));
}

function initVote() {
  const box = $('#voteOptions');
  box.innerHTML = VOTE.map((v) => `<button class="opt" type="button" data-id="${v.id}" style="--c:${v.color}">
    <span class="bar"></span><span class="sw"></span><span><b>${v.name}</b><small>${v.note}</small></span><span class="pc"></span></button>`).join('');

  const showResults = (mine) => {
    const counts = VOTE.map((v) => v.base + (v.id === mine ? 1 : 0));
    const total = counts.reduce((a, b) => a + b, 0);
    box.classList.add('voted');
    [...box.children].forEach((b, i) => {
      b.disabled = true;
      b.classList.toggle('mine', b.dataset.id === mine);
      const pct = Math.round((counts[i] / total) * 100);
      b.querySelector('.pc').textContent = pct + '%';
      requestAnimationFrame(() => { b.querySelector('.bar').style.width = pct + '%'; });
    });
    const email = read('stickler.dibs');
    if (email) { $('#dibsOk').hidden = false; $('#dibsOk').textContent = `Thanks! We'll email ${email} when No. 6 drops.`; }
    else $('#dibsForm').hidden = false;
  };

  const mine = read('stickler.vote');
  if (mine) showResults(mine);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.opt');
    if (!b || b.disabled) return;
    write('stickler.vote', b.dataset.id);
    showResults(b.dataset.id);
    toast(`Vote counted for ${VOTE.find((v) => v.id === b.dataset.id).name}.`);
  });

  $('#dibsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#dibsEmail');
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) { toast('That email looks a little melted. Try again?'); return; }
    write('stickler.dibs', input.value.trim());
    $('#dibsForm').hidden = true;
    $('#dibsOk').hidden = false;
    $('#dibsOk').textContent = `Thanks! We'll email ${input.value.trim()} when No. 6 drops.`;
  });
  $('#voteBtn').addEventListener('click', () => openModal('voteModal'));
}

export function initExtras() {
  initLucky();
  initVote();
  document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); openModal(el.dataset.open); }));
}
