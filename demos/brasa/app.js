const DONE = ['Doneness', [['Medium rare', 0], ['Medium', 0], ['Well done', 0]]];
const MENU = {
  Starters: [
    { id: 'flatbread', name: 'Fire flatbread', text: 'Blistered in the wood oven, brushed with garlic butter and herbs.', price: 6, veg: true, options: ['Dip', [['Garlic butter', 0], ['Whipped feta', 2]]] },
    { id: 'corn', name: 'Charred corn', text: 'Straight off the grate with lime, cheese and chili.', price: 5, veg: true },
    { id: 'empanadas', name: 'Smoked empanadas', text: 'Three pieces with our house sauce.', price: 7, tag: 'Popular' },
  ],
  Grill: [
    { id: 'steak', name: 'Skirt steak', text: '250 g over hardwood, sliced, with chimichurri.', price: 19, tag: 'House favourite', options: DONE },
    { id: 'chicken', name: 'Half chicken', text: 'Wood roasted until the skin crackles. Lemon on the side.', price: 14 },
    { id: 'burger', name: 'Brasa burger', text: 'Smoked cheddar, slow onions, toasted bun.', price: 12, options: DONE },
    { id: 'trout', name: 'Grilled trout', text: 'Whole fillet with a green salad and burnt lemon.', price: 17 },
  ],
  Drinks: [
    { id: 'lemonade', name: 'Mint lemonade', text: 'Pressed to order, plenty of mint.', price: 4, veg: true, options: ['Size', [['Glass', 0], ['Jug', 7]]] },
    { id: 'beer', name: 'Craft lager', text: 'Cold, 330 ml.', price: 5, veg: true },
    { id: 'coffee', name: 'Filter coffee', text: 'Beans from a local roaster.', price: 3, veg: true },
  ],
  Sweet: [
    { id: 'flan', name: 'Burnt flan', text: 'Dark caramel and cream.', price: 5, veg: true },
    { id: 'torte', name: 'Chocolate torte', text: 'Dense, with a pinch of sea salt.', price: 6, veg: true, tag: 'New' },
  ],
};
const $ = (id) => document.getElementById(id);
const DISHES = Object.fromEntries(Object.values(MENU).flat().map((d) => [d.id, d]));
const cart = []; // { id, option, extra, note, qty }
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- menu ---------- */
$('menu').innerHTML = Object.entries(MENU).map(([cat, dishes]) => `<section id="${cat}"><h2>${cat}</h2><div class="list">${dishes.map((d) => `
  <article data-veg="${Boolean(d.veg)}">
    <button type="button" class="open" data-open="${d.id}">
      <span class="pic"><img src="assets/${d.id}.webp" alt="" loading="lazy">${d.tag ? `<em>${d.tag}</em>` : ''}</span>
      <span class="what"><strong>${d.name}</strong><span>${d.text}</span><b>$${d.price}</b></span>
    </button>
    <button type="button" class="plus" data-quick="${d.id}" aria-label="Add ${d.name}">+</button>
  </article>`).join('')}</div></section>`).join('');
$('cats').innerHTML = Object.keys(MENU).map((c, i) => `<a href="#${c}" class="${i ? '' : 'on'}">${c}</a>`).join('');

// Highlight the section being read.
const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  [...$('cats').children].forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${e.target.id}`));
}), { rootMargin: '-30% 0px -60% 0px' });
document.querySelectorAll('main section').forEach((s) => spy.observe(s));

const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
}), { threshold: 0.1 });
document.querySelectorAll('article').forEach((a) => seen.observe(a));

$('veg').addEventListener('change', (e) => document.body.classList.toggle('veg-only', e.target.checked));

/* ---------- order ---------- */
const priceOf = (line) => (DISHES[line.id].price + line.extra) * line.qty;

function add(line, from) {
  const same = cart.find((l) => l.id === line.id && l.option === line.option && l.note === line.note);
  if (same) same.qty += line.qty; else cart.push(line);
  renderCart();
  if (from && !still) fly(from, line.id);
}

function fly(from, id) {
  const target = $('bar').offsetParent !== null || getComputedStyle($('bar')).display !== 'none' ? $('bar') : $('total');
  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
  const dot = Object.assign(document.createElement('img'), { className: 'fly', src: `assets/${id}.webp`, alt: '' });
  dot.style.left = `${a.x + a.width / 2 - 28}px`;
  dot.style.top = `${a.y + a.height / 2 - 28}px`;
  document.body.append(dot);
  const dx = b.x + b.width / 2 - (a.x + a.width / 2), dy = b.y + b.height / 2 - (a.y + a.height / 2);
  dot.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 120}px) scale(1.15)` }, { transform: `translate(${dx}px, ${dy}px) scale(.25)` }], { duration: 700, easing: 'cubic-bezier(.5,0,.5,1)' }).onfinish = () => {
    dot.remove();
    target.animate([{ scale: 1.08 }, { scale: 1 }], 300);
  };
}

function renderCart() {
  const total = cart.reduce((t, l) => t + priceOf(l), 0);
  const count = cart.reduce((t, l) => t + l.qty, 0);
  $('cart').innerHTML = cart.map((l, i) => `<li>
    <img src="assets/${l.id}.webp" alt="">
    <div><strong>${DISHES[l.id].name}</strong><small></small><b>$${priceOf(l)}</b></div>
    <div class="stepper"><button type="button" data-line="${i}" data-by="-1" aria-label="One less">−</button><output>${l.qty}</output><button type="button" data-line="${i}" data-by="1" aria-label="One more">+</button></div>
  </li>`).join('') || '<li class="none">Nothing yet. Tap a dish to start.</li>';
  // Notes are typed by the guest, so they go in as text, never as HTML.
  $('cart').querySelectorAll('small').forEach((el, i) => (el.textContent = [cart[i].option, cart[i].note].filter(Boolean).join(' · ')));
  $('total').textContent = $('bar-total').textContent = `$${total}`;
  $('bar-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  const table = $('table').value || '?';
  document.querySelector('.table-no').textContent = table;
  const lines = cart.map((l) => `${l.qty} x ${DISHES[l.id].name}${l.option ? ` (${l.option})` : ''}${l.note ? ` - ${l.note}` : ''}`);
  $('send').href = `https://wa.me/15550100?text=${encodeURIComponent(`Table ${table}\n${lines.join('\n')}\nTotal: $${total}`)}`;
  $('send').classList.toggle('off', !cart.length);
  document.body.classList.toggle('has-order', cart.length > 0);
}

/* ---------- dish sheet ---------- */
let open = null, qty = 1;
const choice = () => {
  const picked = $('d-options').querySelector('input:checked');
  return picked ? { option: picked.value, extra: Number(picked.dataset.extra) } : { option: '', extra: 0 };
};
const label = () => ($('dish-form').querySelector('.add').textContent = `Add ${qty} · $${(open.price + choice().extra) * qty}`);

function show(id) {
  open = DISHES[id];
  qty = 1;
  $('dish-form').reset();
  $('d-img').src = `assets/${id}.webp`;
  $('d-img').alt = open.name;
  $('d-name').textContent = open.name;
  $('d-text').textContent = open.text;
  $('d-qty').textContent = qty;
  $('d-options').hidden = !open.options;
  $('d-options').innerHTML = open.options ? `<legend>${open.options[0]}</legend>` + open.options[1].map(([n, extra], i) => `<label><input type="radio" name="option" value="${n}" data-extra="${extra}" ${i ? '' : 'checked'}><span>${n}${extra ? ` +$${extra}` : ''}</span></label>`).join('') : '';
  label();
  $('dish').showModal();
}

$('d-options').addEventListener('change', label);
$('dish-form').querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
  qty = Math.max(1, Math.min(20, qty + Number(b.dataset.step)));
  $('d-qty').textContent = qty;
  label();
}));
$('dish-form').addEventListener('submit', () => {
  const from = document.querySelector(`[data-open="${open.id}"] img`);
  add({ id: open.id, qty, note: $('dish-form').elements.note.value.trim(), ...choice() }, from);
});
$('dish').addEventListener('click', (e) => { if (e.target === $('dish') || e.target.closest('.x')) $('dish').close(); });

document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]'), quick = e.target.closest('[data-quick]'), step = e.target.closest('[data-line]');
  if (opener) show(opener.dataset.open);
  if (quick) {
    const dish = DISHES[quick.dataset.quick];
    add({ id: dish.id, qty: 1, note: '', option: dish.options?.[1][0][0] || '', extra: 0 }, quick);
  }
  if (step) {
    const i = Number(step.dataset.line);
    cart[i].qty += Number(step.dataset.by);
    if (cart[i].qty <= 0) cart.splice(i, 1);
    renderCart();
  }
});
$('table').addEventListener('input', renderCart);
$('bar').addEventListener('click', () => document.body.classList.add('show-order'));
$('hide-order').addEventListener('click', () => document.body.classList.remove('show-order'));
renderCart();

/* ---------- embers over the hero ---------- */
if (!still) {
  const c = $('embers'), g = c.getContext('2d');
  const dots = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() * 1.8, v: 0.0008 + Math.random() * 0.002 }));
  (function draw(t = 0) {
    if (c.width !== c.clientWidth || c.height !== c.clientHeight) { c.width = c.clientWidth; c.height = c.clientHeight; }
    g.clearRect(0, 0, c.width, c.height);
    for (const d of dots) {
      d.y -= d.v;
      if (d.y < 0) d.y = 1;
      g.fillStyle = `rgba(255,${130 + d.s * 45},60,${d.y * 0.9})`;
      g.beginPath();
      g.arc(d.x * c.width + Math.sin(t / 900 + d.s * 9) * 10, d.y * c.height, d.s, 0, 7);
      g.fill();
    }
    requestAnimationFrame(draw);
  })();
}
