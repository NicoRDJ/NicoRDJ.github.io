const { PRODUCTS, CHANNELS, orders, END } = Store;
const $ = (id) => document.getElementById(id);
const byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/* Builds elements with text content only, so typed input is never read as HTML. */
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
function s(tag, props = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

const state = { page: 'overview', range: 30, channel: 'All', query: '', status: 'All', sort: 'date', dir: -1, at: 0, table: false };
const PAGE_SIZE = 12;
const TITLES = { overview: 'Overview', orders: 'Orders', products: 'Products', customers: 'Customers' };
const ICONS = { Paid: '●', Shipped: '✓', Pending: '◔', Refunded: '↩' };

const current = () => Store.windowOf(orders, state.range, state.channel);
const previous = () => Store.windowOf(orders, state.range, state.channel, 1);
const tag = (status) => h('span', { class: `tag ${status}` }, h('i', { 'aria-hidden': 'true' }, ICONS[status]), status);
const thumb = (id) => h('img', { class: 'thumb', src: `img/${id}.webp`, alt: '' });
const panel = (title, extra, ...body) => h('section', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h2', {}, title), extra), ...body);

/* ---------- charts ---------- */
function spark(values) {
  const max = Math.max(...values, 1), w = 120, height = 32;
  const points = values.map((v, i) => `${(i * w) / (values.length - 1 || 1)},${height - 3 - (v / max) * (height - 6)}`).join(' ');
  return s('svg', { viewBox: `0 0 ${w} ${height}`, class: 'spark', 'aria-hidden': 'true', preserveAspectRatio: 'none' }, s('polyline', { points }));
}

const niceMax = (v) => {
  const step = 10 ** Math.floor(Math.log10(v || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => m >= v);
};

/* Revenue per day with the previous period behind it, and a crosshair tooltip. */
function lineChart(box, now, before) {
  const width = box.clientWidth, height = width < 500 ? 220 : 280;
  const left = 46, right = 8, top = 10, bottom = 24;
  const max = niceMax(Math.max(...now.map((d) => d.revenue), ...before.map((d) => d.revenue)));
  const x = (i) => left + (i * (width - left - right)) / (now.length - 1);
  const y = (v) => top + (1 - v / max) * (height - top - bottom);
  const path = (list) => list.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.revenue).toFixed(1)}`).join('');
  const svg = s('svg', { width, height, role: 'img', 'aria-label': 'Revenue per day compared with the previous period. A table view is available.' });
  for (let k = 0; k <= 4; k++) {
    const value = (max * k) / 4;
    svg.append(s('line', { x1: left, x2: width - right, y1: y(value), y2: y(value), class: 'grid' }));
    const label = s('text', { x: left - 8, y: y(value) + 4, 'text-anchor': 'end' });
    label.textContent = value >= 1000 ? `$${value / 1000}k` : `$${value}`;
    svg.append(label);
  }
  const ticks = Math.min(width < 500 ? 4 : 7, now.length);
  for (let k = 0; k < ticks; k++) {
    const i = Math.round((k * (now.length - 1)) / (ticks - 1));
    const label = s('text', { x: x(i), y: height - 6, 'text-anchor': k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle' });
    label.textContent = day(now[i].date);
    svg.append(label);
  }
  const cross = s('line', { y1: top, y2: height - bottom, class: 'cross' });
  const dot = s('circle', { r: 4.5, class: 'dot' });
  svg.append(
    s('path', { d: `${path(now)}L${x(now.length - 1)},${y(0)}L${x(0)},${y(0)}Z`, class: 'area' }),
    s('path', { d: path(before), class: 'before' }),
    s('path', { d: path(now), class: 'now', pathLength: 1 }),
    cross, dot,
  );
  const tip = h('div', { class: 'tip', hidden: true });
  const move = (event) => {
    const px = event.clientX - svg.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(now.length - 1, Math.round(((px - left) / (width - left - right)) * (now.length - 1))));
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(now[i].revenue));
    svg.classList.add('hover');
    tip.hidden = false;
    tip.replaceChildren(h('b', {}, money(now[i].revenue)), h('span', {}, `${day(now[i].date)} · ${now[i].orders} orders`), h('span', { class: 'was' }, `${money(before[i].revenue)} on ${day(before[i].date)}`));
    tip.style.left = `${Math.min(Math.max(x(i) - 75, 0), width - 160)}px`;
    tip.style.top = `${Math.max(y(now[i].revenue) - 86, 0)}px`;
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; svg.classList.remove('hover'); });
  box.replaceChildren(svg, tip);
}

/* ---------- pages ---------- */
function delta(value, base, unit = '%') {
  if (!base) return h('span', { class: 'delta' }, 'No earlier data');
  const change = unit === '%' ? (value / base - 1) * 100 : value - base;
  return h('span', { class: `delta ${change >= 0 ? 'up' : 'down'}` }, `${change >= 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}${unit === '%' ? '%' : ' pts'}`);
}

function kpis() {
  const now = Store.stats(current(), orders), before = Store.stats(previous(), orders);
  const days = Store.daily(current(), state.range);
  const tiles = [
    ['Revenue', money(now.revenue), delta(now.revenue, before.revenue), days.map((d) => d.revenue)],
    ['Orders', now.orders.toLocaleString('en-US'), delta(now.orders, before.orders), days.map((d) => d.orders)],
    ['Average order', `$${now.average.toFixed(2)}`, delta(now.average, before.average), days.map((d) => (d.orders ? d.revenue / d.orders : 0))],
    ['Returning customers', `${now.returning.toFixed(1)}%`, delta(now.returning, before.returning, 'pts'), null],
  ];
  return h('div', { class: 'kpis' }, tiles.map(([name, value, change, trend], i) => {
    const meter = h('div', { class: 'meter' }, h('i'));
    meter.firstChild.style.width = `${now.returning}%`;
    const tile = h('article', { class: 'panel' }, h('p', {}, name), h('b', {}, value), change, trend ? spark(trend) : meter);
    tile.style.setProperty('--i', i);
    return tile;
  }));
}

function overview() {
  const now = Store.daily(current(), state.range), before = Store.daily(previous(), state.range, 1);
  const chart = h('div', { class: 'chart' });
  const table = h('div', { class: 'scroll day-table' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Day'), h('th', { class: 'num' }, 'Orders'), h('th', { class: 'num' }, 'Revenue'))),
    h('tbody', {}, [...now].reverse().map((d) => h('tr', {}, h('td', {}, day(d.date)), h('td', { class: 'num' }, d.orders), h('td', { class: 'num' }, money(d.revenue)))))));
  const toggle = h('button', { type: 'button', class: 'link', onclick: () => { state.table = !state.table; render(); } }, state.table ? 'Show chart' : 'Show table');
  const revenue = panel('Revenue per day', toggle, h('div', { class: 'legend' }, h('span', { class: 'key now' }, 'This period'), h('span', { class: 'key before' }, 'Previous period')), state.table ? table : chart);

  const perChannel = CHANNELS.map((c) => [c, Store.stats(Store.windowOf(orders, state.range, c), orders).revenue]);
  const top = Math.max(...perChannel.map(([, v]) => v));
  const channels = panel('Sales by channel', state.channel === 'All' ? h('small', {}, 'Click to filter') : h('button', { type: 'button', class: 'link', onclick: () => setChannel('All') }, 'Show all'),
    perChannel.map(([name, value]) => {
      const bar = h('i');
      bar.style.width = `${(value / top) * 100}%`;
      return h('button', { type: 'button', class: `bar${state.channel !== 'All' && state.channel !== name ? ' dim' : ''}`, 'aria-pressed': String(state.channel === name), onclick: () => setChannel(state.channel === name ? 'All' : name) },
        h('span', {}, name), h('b', {}, money(value)), bar);
    }));

  const sales = productSales(current()).slice(0, 4);
  const best = panel('Top products', h('a', { class: 'link', href: '#products' }, 'All products'),
    sales.map((p) => h('div', { class: 'row-item' }, thumb(p.id), h('span', {}, p.name, h('small', {}, `${p.units} sold`)), h('b', {}, money(p.revenue)))));
  const latest = panel('Latest orders', h('a', { class: 'link', href: '#orders' }, 'All orders'), orderTable([...current()].reverse().slice(0, 5), false));

  $('page').append(kpis(), h('div', { class: 'grid' }, revenue, channels, latest, best));
  if (!state.table) lineChart(chart, now, before);
}

function productSales(list) {
  const paid = list.filter((o) => o.status !== 'Refunded');
  return PRODUCTS.map((p) => {
    const mine = paid.filter((o) => o.product === p.id);
    return { ...p, units: mine.reduce((n, o) => n + o.qty, 0), revenue: mine.reduce((n, o) => n + o.total, 0), trend: Store.daily(mine, state.range).map((d) => d.revenue) };
  }).sort((a, b) => b.revenue - a.revenue);
}

function orderTable(list, sortable) {
  const columns = [['id', 'Order'], ['date', 'Date'], ['customer', 'Customer'], ['product', 'Product'], ['channel', 'Channel'], ['total', 'Total'], ['status', 'Status']];
  const head = columns.map(([key, name]) => h('th', { class: key === 'total' ? 'num' : key, 'aria-sort': sortable && state.sort === key ? (state.dir > 0 ? 'ascending' : 'descending') : null },
    sortable ? h('button', { type: 'button', onclick: () => { state.dir = state.sort === key ? -state.dir : -1; state.sort = key; state.at = 0; render(); } }, name, state.sort === key ? (state.dir > 0 ? ' ↑' : ' ↓') : '') : name));
  const rows = list.map((o) => h('tr', { tabindex: 0, onclick: () => openOrder(o), onkeydown: (e) => e.key === 'Enter' && openOrder(o) },
    h('td', { class: 'id' }, `#${o.id}`), h('td', { class: 'date' }, day(o.date)), h('td', { class: 'customer' }, o.customer), h('td', { class: 'product' }, `${byId[o.product].name}${o.qty > 1 ? ` × ${o.qty}` : ''}`),
    h('td', { class: 'channel' }, o.channel), h('td', { class: 'num' }, money(o.total)), h('td', { class: 'status' }, tag(o.status))));
  return h('div', { class: 'scroll' }, h('table', { class: 'orders' }, h('thead', {}, h('tr', {}, head)), h('tbody', {}, rows)));
}

function filteredOrders() {
  const q = state.query.trim().toLowerCase();
  return current()
    .filter((o) => (state.status === 'All' || o.status === state.status) && (!q || `#${o.id} ${o.customer} ${byId[o.product].name}`.toLowerCase().includes(q)))
    .sort((a, b) => {
      const va = state.sort === 'product' ? byId[a.product].name : a[state.sort];
      const vb = state.sort === 'product' ? byId[b.product].name : b[state.sort];
      return (va > vb ? 1 : va < vb ? -1 : a.id - b.id) * state.dir;
    });
}

function ordersPage() {
  const results = h('div');
  const draw = () => {
    const list = filteredOrders();
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    state.at = Math.min(state.at, pages - 1);
    results.replaceChildren(
      list.length ? orderTable(list.slice(state.at * PAGE_SIZE, (state.at + 1) * PAGE_SIZE), true) : h('p', { class: 'empty' }, 'No orders match. Clear the search or widen the date range.'),
      h('div', { class: 'pager' }, h('span', {}, `${list.length.toLocaleString('en-US')} orders · page ${state.at + 1} of ${pages}`),
        h('button', { type: 'button', disabled: state.at === 0, onclick: () => { state.at -= 1; render(); } }, 'Previous'),
        h('button', { type: 'button', disabled: state.at >= pages - 1, onclick: () => { state.at += 1; render(); } }, 'Next')),
    );
  };
  const search = h('input', { type: 'search', class: 'field', placeholder: 'Search by order, customer or product', 'aria-label': 'Search orders', value: state.query, oninput: (e) => { state.query = e.target.value; state.at = 0; draw(); } });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Status' }, ['All', 'Pending', 'Paid', 'Shipped', 'Refunded'].map((name) =>
    h('button', { type: 'button', 'aria-pressed': String(state.status === name), onclick: () => { state.status = name; state.at = 0; render(); } }, name)));
  draw();
  $('page').append(h('section', { class: 'panel' }, h('div', { class: 'bar-tools' }, search, chips), results));
}

function productsPage() {
  const list = productSales(current());
  $('page').append(h('div', { class: 'products' }, list.map((p, i) => {
    const perDay = p.units / state.range;
    const left = perDay ? Math.floor(p.stock / perDay) : Infinity;
    const level = left < 7 ? ['critical', '! Reorder now'] : left < 21 ? ['warning', '△ Reorder soon'] : ['good', '✓ In stock'];
    const card = h('article', { class: 'panel product' }, h('div', { class: 'shot' }, h('img', { src: `img/${p.id}.webp`, alt: p.name })),
      h('h2', {}, p.name), h('p', { class: 'price' }, money(p.price)), h('span', { class: `stock ${level[0]}` }, level[1]),
      h('dl', {}, h('div', {}, h('dt', {}, 'Sold'), h('dd', {}, p.units)), h('div', {}, h('dt', {}, 'Revenue'), h('dd', {}, money(p.revenue))), h('div', {}, h('dt', {}, 'In stock'), h('dd', {}, p.stock)), h('div', {}, h('dt', {}, 'Days left'), h('dd', {}, Number.isFinite(left) ? left : '—'))),
      spark(p.trend));
    card.style.setProperty('--i', i);
    return card;
  })));
}

function customerList() {
  const paid = current().filter((o) => o.status !== 'Refunded');
  const map = new Map();
  for (const o of paid) {
    const c = map.get(o.customer) || { name: o.customer, orders: 0, spent: 0, last: 0 };
    c.orders += 1; c.spent += o.total; c.last = Math.max(c.last, o.date);
    map.set(o.customer, c);
  }
  const seenBefore = new Set(orders.filter((o) => o.date <= END - state.range * Store.DAY).map((o) => o.customer));
  return [...map.values()].sort((a, b) => b.spent - a.spent).map((c, i) => ({ ...c, segment: i < 10 ? 'VIP' : seenBefore.has(c.name) ? 'Returning' : 'New' }));
}

function customersPage() {
  const list = customerList();
  const count = (name) => list.filter((c) => c.segment === name).length;
  const rows = list.slice(0, 25).map((c) => {
    const open = () => { state.query = c.name; state.status = 'All'; state.at = 0; location.hash = 'orders'; };
    return h('tr', { tabindex: 0, onclick: open, onkeydown: (e) => e.key === 'Enter' && open() },
      h('td', {}, h('span', { class: 'avatar' }, c.name[0]), c.name), h('td', {}, h('span', { class: `seg-tag ${c.segment}` }, c.segment)), h('td', { class: 'num' }, c.orders), h('td', { class: 'num' }, money(c.spent)), h('td', { class: 'last' }, day(c.last)));
  });
  $('page').append(
    h('div', { class: 'kpis three' }, [['Customers', list.length], ['New', count('New')], ['Returning', count('Returning') + count('VIP')]].map(([name, value], i) => {
      const tile = h('article', { class: 'panel' }, h('p', {}, name), h('b', {}, value));
      tile.style.setProperty('--i', i);
      return tile;
    })),
    panel('Top customers', h('small', {}, 'Click a name to see their orders'), h('div', { class: 'scroll' }, h('table', { class: 'customers' }, h('thead', {}, h('tr', {}, h('th', {}, 'Customer'), h('th', {}, 'Segment'), h('th', { class: 'num' }, 'Orders'), h('th', { class: 'num' }, 'Spent'), h('th', { class: 'last' }, 'Last order'))), h('tbody', {}, rows)))),
  );
}

/* ---------- order drawer ---------- */
let lastFocus = null;
function closeDrawer() {
  $('drawer').hidden = true;
  lastFocus?.focus();
}
function openOrder(order) {
  if ($('drawer').hidden) lastFocus = document.activeElement;
  const product = byId[order.product];
  const history = orders.filter((o) => o.customer === order.customer && o.status !== 'Refunded');
  const next = { Pending: ['Mark as paid', 'Paid'], Paid: ['Mark as shipped', 'Shipped'] }[order.status];
  const close = h('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: closeDrawer }, '×');
  $('drawer').replaceChildren(h('div', { class: 'veil', onclick: closeDrawer }), h('aside', { role: 'dialog', 'aria-label': `Order ${order.id}` }, close,
    h('h2', {}, `Order #${order.id}`), h('p', { class: 'muted' }, `${day(order.date)} · ${order.channel}`), tag(order.status),
    h('div', { class: 'row-item big' }, thumb(order.product), h('span', {}, product.name, h('small', {}, `${order.qty} × ${money(product.price)}`)), h('b', {}, money(order.total))),
    h('h3', {}, 'Customer'), h('p', {}, order.customer), h('p', { class: 'muted' }, `${history.length} orders · ${money(history.reduce((n, o) => n + o.total, 0))} spent`),
    next && h('button', { type: 'button', class: 'primary', onclick: () => { order.status = next[1]; render(); openOrder(order); toast(`Order #${order.id} marked as ${next[1].toLowerCase()}`); } }, next[0])));
  $('drawer').hidden = false;
  close.focus();
}

/* ---------- export, toast, theme ---------- */
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2400);
}
function exportRows() {
  if (state.page === 'products') return [['Product', 'Price', 'Units sold', 'Revenue', 'In stock'], ...productSales(current()).map((p) => [p.name, p.price, p.units, p.revenue, p.stock])];
  if (state.page === 'customers') return [['Customer', 'Segment', 'Orders', 'Spent'], ...customerList().map((c) => [c.name, c.segment, c.orders, c.spent])];
  const list = state.page === 'orders' ? filteredOrders() : current();
  return [['Order', 'Date', 'Customer', 'Product', 'Quantity', 'Channel', 'Total', 'Status'], ...list.map((o) => [o.id, new Date(o.date).toISOString().slice(0, 10), o.customer, byId[o.product].name, o.qty, o.channel, o.total, o.status])];
}
function exportCsv() {
  const rows = exportRows();
  const link = h('a', { href: URL.createObjectURL(new Blob([Store.csv(rows)], { type: 'text/csv' })), download: `pulse-${state.page}.csv` });
  link.click();
  URL.revokeObjectURL(link.href);
  toast(`Exported ${rows.length - 1} rows`);
}
function toggleTheme() {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('pulse-theme', document.documentElement.dataset.theme); } catch {}
}

/* ---------- command palette ---------- */
let picked = 0, found = [];
function commands(q) {
  const list = Object.entries(TITLES).map(([key, name]) => ({ label: name, hint: 'Page', run: () => (location.hash = key) }));
  list.push({ label: 'Switch light or dark mode', hint: 'Action', run: toggleTheme }, { label: 'Export CSV', hint: 'Action', run: exportCsv });
  if (q) {
    for (const p of PRODUCTS) list.push({ label: p.name, hint: 'Product', run: () => { state.query = p.name; state.status = 'All'; state.at = 0; location.hash = 'orders'; render(); } });
    for (const name of new Set(current().map((o) => o.customer))) list.push({ label: name, hint: 'Customer', run: () => { state.query = name; state.status = 'All'; state.at = 0; location.hash = 'orders'; render(); } });
    for (const o of current()) list.push({ label: `#${o.id} · ${o.customer}`, hint: 'Order', run: () => openOrder(o) });
  }
  return list.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 7);
}
function drawCommands() {
  found = commands($('query').value.trim().toLowerCase());
  picked = Math.min(picked, Math.max(0, found.length - 1));
  $('results').replaceChildren(...found.map((c, i) => h('li', {}, h('button', { type: 'button', class: i === picked ? 'on' : '', onclick: () => run(i) }, c.label, h('small', {}, c.hint)))));
  if (!found.length) $('results').append(h('li', { class: 'empty' }, 'Nothing found'));
}
function run(i) {
  const command = found[i];
  $('palette').close();
  command?.run();
}
function openPalette() {
  if ($('palette').open) return;
  $('query').value = '';
  picked = 0;
  drawCommands();
  $('palette').showModal();
}

/* ---------- shell ---------- */
function setChannel(name) {
  state.channel = name;
  state.at = 0;
  $('channel').value = name;
  render();
}
function render() {
  $('title').textContent = TITLES[state.page];
  $('subtitle').textContent = `${day(END - (state.range - 1) * Store.DAY)} to ${day(END)}, 2026 · ${state.channel === 'All' ? 'all channels' : state.channel}`;
  document.querySelectorAll('[data-page]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.page === state.page));
  document.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.range) === state.range)));
  $('pending').textContent = orders.filter((o) => o.status === 'Pending').length || '';
  $('page').replaceChildren();
  ({ overview, orders: ordersPage, products: productsPage, customers: customersPage })[state.page]();
}
function route() {
  const page = location.hash.slice(1);
  state.page = TITLES[page] ? page : 'overview';
  $('drawer').hidden = true;
  $('page').classList.remove('enter');
  render();
  void $('page').offsetWidth;
  $('page').classList.add('enter');
  scrollTo(0, 0);
}

$('channel').append(h('option', { value: 'All' }, 'All channels'), ...CHANNELS.map((c) => h('option', { value: c }, c)));
$('channel').addEventListener('change', (e) => setChannel(e.target.value));
document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { state.range = Number(b.dataset.range); state.at = 0; render(); }));
$('export').addEventListener('click', exportCsv);
$('theme').addEventListener('click', toggleTheme);
$('search-open').addEventListener('click', openPalette);
$('query').addEventListener('input', () => { picked = 0; drawCommands(); });
$('query').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); picked = (picked + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1); drawCommands(); }
  if (e.key === 'Enter') { e.preventDefault(); run(picked); }
});
$('palette').addEventListener('click', (e) => e.target === $('palette') && $('palette').close());
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  if (e.key === 'Escape' && !$('drawer').hidden) closeDrawer();
});
addEventListener('hashchange', route);
let resizeTimer, lastWidth = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastWidth) return; lastWidth = innerWidth; clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 150); });
route();
