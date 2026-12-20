// Deterministic sample data: the same store on every visit. Everything on screen is computed from these orders.
(function (root) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list, weights) => {
    let r = rnd() * weights.reduce((a, b) => a + b, 0);
    return list[weights.findIndex((w) => (r -= w) <= 0)] ?? list[list.length - 1];
  };
  const PRODUCTS = [
    { id: 'beans', name: 'Coffee beans 500g', price: 16, stock: 420, weight: 36 },
    { id: 'mug', name: 'Ceramic mug', price: 18, stock: 240, weight: 24 },
    { id: 'tumbler', name: 'Travel tumbler', price: 28, stock: 38, weight: 17 },
    { id: 'pourover', name: 'Pour over kit', price: 46, stock: 130, weight: 14 },
    { id: 'grinder', name: 'Hand grinder', price: 72, stock: 11, weight: 9 },
  ];
  const CHANNELS = ['Online store', 'Instagram', 'WhatsApp', 'In person'];
  const FIRST = ['Maria', 'James', 'Ana', 'Diego', 'Sofia', 'Liam', 'Noor', 'Mateo', 'Emma', 'Lucas', 'Valentina', 'Omar', 'Chloe', 'Samuel', 'Isabella', 'Kenji', 'Laura', 'Daniel', 'Amara', 'Nicolas'];
  const LAST = 'Acosta Bennett Castro Duarte Evans Flores García Haddad Ibarra Jensen Kim López Moreno Novak Okafor Patel Quintero Rossi Silva Tanaka Urrego Vargas Weber Young Zapata Brooks Cruz Díaz Ferrer Gómez Hughes Ivanov Khan Lima Mejía Nasser Ortiz Peña Reyes Sato Torres Vélez'.split(' ');
  const unused = FIRST.flatMap((first) => LAST.map((last) => `${first} ${last}`));
  const known = [];
  const newcomer = () => {
    const name = unused.splice(Math.floor(rnd() * unused.length), 1)[0];
    known.push(name);
    return name;
  };
  // a store that keeps meeting new people: about one order in eight is a first purchase, and early buyers come back most
  const buyer = () => (known.length < 40 || (rnd() < 0.13 && unused.length) ? newcomer() : known[Math.floor(rnd() ** 1.6 * known.length)]);
  const END = Date.UTC(2026, 11, 19); // last day of the sample
  const DAY = 864e5, DAYS = 300;
  const orders = [];
  let number = 1000;
  for (let d = DAYS - 1; d >= 0; d--) {
    const date = END - d * DAY;
    const weekend = [0, 6].includes(new Date(date).getUTCDay()) ? 1.35 : 1;
    const count = Math.round((7 + (DAYS - d) / 36 + rnd() * 5) * weekend);
    for (let i = 0; i < count; i++) {
      const product = pick(PRODUCTS, PRODUCTS.map((p) => p.weight));
      const qty = pick([1, 2, 3], [70, 22, 8]);
      const customer = buyer();
      let status = 'Shipped';
      if (d < 4) status = rnd() < 0.3 + (3 - d) * 0.18 ? 'Pending' : 'Paid';
      if (rnd() < 0.018) status = 'Refunded';
      orders.push({ id: ++number, date, customer, product: product.id, qty, total: product.price * qty, channel: pick(CHANNELS, [52, 23, 16, 9]), status });
    }
  }
  const api = { PRODUCTS, CHANNELS, orders, END, DAY };

  /* Orders inside the last `range` days (or the window before it), optionally for one channel. */
  api.windowOf = (list, range, channel = 'All', back = 0) => {
    const to = END - back * range * DAY, from = to - range * DAY;
    return list.filter((o) => o.date > from && o.date <= to && (channel === 'All' || o.channel === channel));
  };
  api.stats = (list, all) => {
    const paid = list.filter((o) => o.status !== 'Refunded');
    const revenue = paid.reduce((n, o) => n + o.total, 0);
    const buyers = new Set(paid.map((o) => o.customer));
    const start = paid.length ? Math.min(...paid.map((o) => o.date)) : 0;
    const before = new Set(all.filter((o) => o.date < start && o.status !== 'Refunded').map((o) => o.customer));
    const returning = [...buyers].filter((c) => before.has(c)).length;
    return { revenue, orders: paid.length, average: paid.length ? revenue / paid.length : 0, returning: buyers.size ? (returning / buyers.size) * 100 : 0 };
  };
  api.daily = (list, range, back = 0) => {
    const to = END - back * range * DAY;
    const days = Array.from({ length: range }, (_, i) => ({ date: to - (range - 1 - i) * DAY, revenue: 0, orders: 0 }));
    for (const o of list) {
      const i = range - 1 - Math.round((to - o.date) / DAY);
      if (days[i] && o.status !== 'Refunded') { days[i].revenue += o.total; days[i].orders += 1; }
    }
    return days;
  };
  api.csv = (rows) => rows.map((row) => row.map((cell) => {
    let text = String(cell);
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // never let a spreadsheet run a cell as a formula
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\n');

  if (typeof module !== 'undefined') module.exports = api; else root.Store = api;
})(this);
